import { useMemo, useState } from 'react';
import { Camera, Download, Flame, Search } from 'lucide-react';
import { getHabitColorHex } from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { Heatmap } from '../components/Heatmap';
import { StrengthChart } from '../components/StrengthChart';
import { CoachPanel } from '../components/CoachPanel';
import { exportAnalyticsCSV } from '../db/storage';
import {
  computeExcuseBreakdown,
  computeGlobalAggregates,
  computeHabitStats,
  computeRollingConsistency,
  computeTimeBlockRates,
  computeWeekdayRates,
} from '../utils/engine';
import { generateCoachInsights } from '../utils/coach';
import { downloadScorecardPNG } from '../utils/scorecard';
import { formatReadableDate } from '../utils/dates';
import { cn } from '../utils/cn';

type JournalFilter = 'all' | 'shutdown' | 'note' | 'excuse' | 'relapse';

interface JournalEntry {
  id: string;
  date: string;
  sortTs: number;
  kind: Exclude<JournalFilter, 'all'>;
  title: string;
  body: string;
  meta: string;
}

export function AnalyticsView() {
  const { data, today, notify } = useAppState();
  const [heatmapHabitId, setHeatmapHabitId] = useState('all');
  const [windowDays, setWindowDays] = useState<30 | 90 | 365>(90);
  const [journalQuery, setJournalQuery] = useState('');
  const [journalFilter, setJournalFilter] = useState<JournalFilter>('all');

  const currency = data.settings.currencySymbol || '₹';

  const c7 = useMemo(() => computeRollingConsistency(data, 7, today), [data, today]);
  const c30 = useMemo(() => computeRollingConsistency(data, 30, today), [data, today]);
  const c90 = useMemo(() => computeRollingConsistency(data, 90, today), [data, today]);

  const globals = useMemo(() => computeGlobalAggregates(data, today), [data, today]);
  const insights = useMemo(() => generateCoachInsights(data, today), [data, today]);
  const weekdayData = useMemo(
    () => computeWeekdayRates(data, today, windowDays),
    [data, today, windowDays]
  );
  const timeBlockRates = useMemo(
    () => computeTimeBlockRates(data, today, windowDays),
    [data, today, windowDays]
  );
  const excuses = useMemo(
    () => computeExcuseBreakdown(data, today, windowDays),
    [data, today, windowDays]
  );

  const activeHabits = useMemo(
    () => data.habits.filter((h) => !h.archived),
    [data.habits]
  );

  const journalEntries = useMemo<JournalEntry[]>(() => {
    const habitMap = new Map(data.habits.map((h) => [h.id, h]));
    const items: JournalEntry[] = [];

    for (const sh of Object.values(data.shutdowns)) {
      if (!sh.takeaway.trim()) continue;
      items.push({
        id: `sh-${sh.date}`,
        date: sh.date,
        sortTs: sh.completedAt,
        kind: 'shutdown',
        title: 'Night Shutdown',
        body: sh.takeaway,
        meta: `Energy ${sh.energyRating} · Focus ${sh.focusRating}`,
      });
    }

    for (const log of Object.values(data.habitLogs)) {
      const h = habitMap.get(log.habitId);
      const habitName = h?.title ?? 'Habit';
      if (log.note && log.note.trim()) {
        items.push({
          id: `note-${log.id}`,
          date: log.date,
          sortTs: log.updatedAt,
          kind: 'note',
          title: habitName,
          body: log.note.trim(),
          meta: log.status === 'floor' ? 'Floor' : log.status === 'full' ? 'Full' : log.status,
        });
      }
      if (log.status === 'missed' && log.missReason) {
        items.push({
          id: `exc-${log.id}`,
          date: log.date,
          sortTs: log.updatedAt - 1,
          kind: 'excuse',
          title: habitName,
          body: log.missReason,
          meta: 'Missed',
        });
      }
      if (log.status === 'relapse') {
        if (log.relapses && log.relapses.length > 0) {
          log.relapses.forEach((rel, i) => {
            items.push({
              id: `rel-${log.id}-${i}`,
              date: log.date,
              sortTs: rel.at,
              kind: 'relapse',
              title: habitName,
              body: `Trigger: ${rel.trigger}`,
              meta: 'Relapse',
            });
          });
        } else if (log.relapseTrigger) {
          items.push({
            id: `rel-${log.id}`,
            date: log.date,
            sortTs: log.relapseAt ?? log.updatedAt,
            kind: 'relapse',
            title: habitName,
            body: `Trigger: ${log.relapseTrigger}`,
            meta: 'Relapse',
          });
        }
      }
    }

    return items.sort((a, b) =>
      a.date !== b.date ? b.date.localeCompare(a.date) : b.sortTs - a.sortTs
    );
  }, [data.habits, data.habitLogs, data.shutdowns]);

  const filteredJournal = useMemo(() => {
    const q = journalQuery.trim().toLowerCase();
    return journalEntries.filter((entry) => {
      if (journalFilter !== 'all' && entry.kind !== journalFilter) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.body.toLowerCase().includes(q) ||
        entry.meta.toLowerCase().includes(q) ||
        entry.date.includes(q)
      );
    });
  }, [journalEntries, journalFilter, journalQuery]);

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-[var(--text-muted)]">Honest numbers &amp; pattern diagnostics</p>
          <h1 className="text-[30px] sm:text-[36px] font-semibold tracking-[-0.04em] leading-[1.08] mt-1">
            Analytics
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="seg-track">
            {([30, 90, 365] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWindowDays(w)}
                className={cn('seg-pill px-3 py-1 font-mono-num', windowDays === w && 'seg-pill-active')}
              >
                {w}d
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              downloadScorecardPNG(data, today);
              notify('Scorecard PNG downloaded.', 'emerald');
            }}
            className="os-btn-secondary px-3.5 py-2 text-[12px] inline-flex items-center gap-1.5"
          >
            <Camera className="w-3.5 h-3.5" />
            Scorecard
          </button>
          <button
            type="button"
            onClick={() => {
              exportAnalyticsCSV(data);
              notify('CSV exported.', 'emerald');
            }}
            className="os-btn-secondary px-3.5 py-2 text-[12px] inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      </header>

      {/* Open Monumental Metrics — Zero nested boxes */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 px-1 pb-6 border-b border-[var(--hairline)]">
        {[
          { label: '7-day', value: `${c7}`, unit: '%', color: c7 >= 75 ? 'var(--accent)' : c7 >= 50 ? 'var(--amber)' : 'var(--danger)' },
          { label: '30-day', value: `${c30}`, unit: '%', color: c30 >= 75 ? 'var(--accent)' : c30 >= 50 ? 'var(--amber)' : 'var(--danger)' },
          { label: '90-day', value: `${c90}`, unit: '%', color: c90 >= 75 ? 'var(--accent)' : c90 >= 50 ? 'var(--amber)' : 'var(--danger)' },
          { label: 'Strength', value: `${globals.avgHabitStrength}`, unit: '%', color: 'var(--text)' },
          { label: 'Best streak', value: `${globals.bestStreakOverall}`, unit: 'd', color: 'var(--amber)' },
          { label: 'Focus time', value: `${globals.totalFocusedHours}`, unit: 'h', color: 'var(--sky)' },
        ].map((kpi) => (
          <div key={kpi.label}>
            <div className="text-[11.5px] text-[var(--text-muted)]">{kpi.label}</div>
            <div className="display-num text-[36px] mt-2" style={{ color: kpi.color }}>
              {kpi.value}
              <span className="text-[14px] text-[var(--text-muted)] ml-0.5">{kpi.unit}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Coach Diagnostics */}
      <CoachPanel insights={insights} />

      {/* Strength Curve + 365-Day Heatmap */}
      <StrengthChart
        data={data}
        today={today}
        selectedHabitId={heatmapHabitId}
        daysWindow={Math.max(60, windowDays)}
      />

      <Heatmap
        data={data}
        today={today}
        selectedHabitId={heatmapHabitId}
        onSelectHabit={setHeatmapHabitId}
      />

      {/* Reclaimed Telemetry */}
      {(globals.totalMinutesReclaimed > 0 || globals.totalMoneyReclaimed > 0 || globals.totalUrgesSurfed > 0) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 px-1 py-4 border-y border-[var(--hairline)]">
          <div>
            <div className="text-[11.5px] text-[var(--text-muted)]">Urges surfed</div>
            <div className="display-num text-[34px] mt-1.5 text-[var(--sky)]">{globals.totalUrgesSurfed}</div>
          </div>
          <div>
            <div className="text-[11.5px] text-[var(--text-muted)]">Time reclaimed</div>
            <div className="display-num text-[34px] mt-1.5 text-[var(--accent)]">
              {(globals.totalMinutesReclaimed / 60).toFixed(1)}
              <span className="text-[14px] text-[var(--text-muted)] ml-0.5">h</span>
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-[var(--text-muted)]">Money saved</div>
            <div className="display-num text-[34px] mt-1.5 text-[var(--amber)]">
              {currency}{globals.totalMoneyReclaimed.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-[var(--text-muted)]">Identity votes</div>
            <div className="display-num text-[34px] mt-1.5">{globals.totalIdentityVotes}</div>
          </div>
        </div>
      )}

      {/* Breakdowns */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Weakest Day */}
        <section className="os-card p-6 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-medium tracking-[-0.02em]">Weekday Rhythm</h2>
              <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">Last {windowDays} days</p>
            </div>
            {weekdayData.weakest && (
              <span className="text-[11px] font-mono-num text-[var(--danger)]">
                {weekdayData.weakest.shortLabel} {weekdayData.weakest.rate}%
              </span>
            )}
          </div>

          <div className="grid grid-cols-7 gap-2.5 items-end h-[150px] pt-2">
            {weekdayData.stats.map((s) => {
              const isWeakest = weekdayData.weakest?.dow === s.dow && s.sampleDays > 0;
              return (
                <div key={s.dow} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className={cn('font-mono-num text-[10px]', isWeakest ? 'text-[var(--danger)]' : 'text-[var(--text-muted)]')}>
                    {s.sampleDays > 0 ? s.rate : '—'}
                  </span>
                  <div className="w-[10px] flex-1 bg-[var(--surface-subtle)] rounded-full overflow-hidden flex items-end">
                    <div
                      className="w-full rounded-full transition-all duration-500"
                      style={{
                        height: `${s.sampleDays > 0 ? Math.max(8, s.rate) : 0}%`,
                        backgroundColor: isWeakest ? 'var(--danger)' : s.rate >= 78 ? 'var(--accent)' : 'var(--amber)',
                        opacity: isWeakest ? 0.9 : 0.78,
                      }}
                    />
                  </div>
                  <span className={cn('text-[10px]', isWeakest ? 'text-[var(--danger)] font-medium' : 'text-[var(--text-muted)]')}>
                    {s.shortLabel.slice(0, 2)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Peak Execution Window */}
        <section className="os-card p-6 space-y-5">
          <div>
            <h2 className="text-[15px] font-medium tracking-[-0.02em]">Peak Windows</h2>
            <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">Completion by time block</p>
          </div>
          <div className="space-y-4">
            {timeBlockRates.map((tb) => (
              <div key={tb.slot} className="space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: tb.color }} />
                    {tb.label}
                  </span>
                  <span className="font-mono-num">
                    <strong className="font-medium text-[var(--text)]">{tb.rate}%</strong>
                    <span className="text-[var(--text-muted)] ml-1.5">{tb.completed}/{tb.total}</span>
                  </span>
                </div>
                <div className="h-[4px] rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${tb.rate}%`, backgroundColor: tb.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Excuses */}
        <section className="os-card p-6 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-medium tracking-[-0.02em]">Failure Modes</h2>
              <p className="text-[11.5px] text-[var(--text-muted)] mt-0.5">Excuses &amp; relapse triggers</p>
            </div>
            {globals.untaggedMissCount > 0 && (
              <span className="text-[10.5px] font-mono-num text-[var(--text-muted)]">
                {globals.untaggedMissCount} untagged
              </span>
            )}
          </div>
          {excuses.length === 0 ? (
            <div className="py-10 text-center text-[12px] text-[var(--text-muted)]">Zero excuses logged.</div>
          ) : (
            <div className="space-y-4">
              {excuses.slice(0, 5).map((ex, i) => (
                <div key={`${ex.kind}-${ex.reason}`} className="space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="truncate text-[var(--text-secondary)]">{ex.reason}</span>
                    <span className="font-mono-num text-[var(--text)] shrink-0 ml-2">
                      {ex.count} <span className="text-[var(--text-muted)]">({ex.percent}%)</span>
                    </span>
                  </div>
                  <div className="h-[4px] rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${ex.percent}%`,
                        backgroundColor: i === 0 ? 'var(--danger)' : ex.kind === 'trigger' ? 'var(--amber)' : 'var(--text-muted)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Per-Habit Reality Ledger */}
      <section className="os-card overflow-hidden">
        <div className="px-6 py-5 border-b border-[var(--hairline)] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-medium tracking-[-0.02em]">Tracker Ledger</h2>
            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
              Click any row to filter the Strength Curve and Heatmap.
            </p>
          </div>
          <span className="font-mono-num text-[11.5px] text-[var(--text-muted)]">
            {globals.totalRepsAndUnits.toLocaleString()} total reps/units
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--hairline)] text-[10.5px] font-medium text-[var(--text-muted)]">
                <th className="px-6 py-3 font-medium">Tracker</th>
                <th className="px-3 py-3 text-right font-medium">Strength</th>
                <th className="px-3 py-3 text-right font-medium">Streak</th>
                <th className="px-3 py-3 text-right font-medium">Best</th>
                <th className="px-3 py-3 text-right font-medium">Full / Floor / Miss</th>
                <th className="px-6 py-3 text-right font-medium">Logged</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)] text-[12.5px]">
              {activeHabits.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[var(--text-muted)]">
                    No active trackers yet.
                  </td>
                </tr>
              ) : (
                activeHabits.map((h) => {
                  const s = computeHabitStats(data, h, today);
                  const hex = getHabitColorHex(h.color);
                  const isFiltered = heatmapHabitId === h.id;
                  return (
                    <tr
                      key={h.id}
                      className={cn(
                        'hover:bg-[var(--card-hover)] cursor-pointer transition-colors',
                        isFiltered && 'bg-[var(--surface-subtle)]'
                      )}
                      onClick={() => setHeatmapHabitId(isFiltered ? 'all' : h.id)}
                    >
                      <td className="px-6 py-3.5 font-medium">
                        <span className="inline-flex items-center gap-2.5">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: hex }} />
                          <span>{h.title}</span>
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-num font-medium" style={{ color: hex }}>
                        {s.habitStrength}%
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-num">
                        <span className="inline-flex items-center gap-1 justify-end">
                          <Flame className="w-3 h-3 text-[var(--amber)]" />
                          {s.currentStreak}d
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-num text-[var(--text-muted)]">
                        {s.bestStreak}d
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-num">
                        <span className="text-[var(--accent)]">{s.totalFull}</span>
                        <span className="text-[var(--text-muted)] mx-1">/</span>
                        <span className="text-[var(--amber)]">{s.totalFloor}</span>
                        <span className="text-[var(--text-muted)] mx-1">/</span>
                        <span className="text-[var(--danger)]">{s.totalMissed}</span>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono-num text-[var(--text-secondary)]">
                        {h.mode === 'vice'
                          ? `${s.totalMissed} relapse${s.totalMissed === 1 ? '' : 's'}`
                          : h.type === 'timed'
                          ? `${(s.totalLoggedValue / 60).toFixed(1)}h`
                          : `${s.totalLoggedValue.toLocaleString()} ${
                              h.unit === 'session' && s.totalLoggedValue !== 1 ? 'sessions' : h.unit
                            }`}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Searchable Execution Journal */}
      <section className="os-card p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-medium tracking-[-0.02em]">Execution Journal</h2>
            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
              Takeaways, notes, misses &amp; triggers ({filteredJournal.length})
            </p>
          </div>
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={journalQuery}
              onChange={(e) => setJournalQuery(e.target.value)}
              placeholder="Search logs…"
              aria-label="Search execution journal"
              className="os-input w-full pl-9 pr-4 py-2 text-[12px] rounded-full"
            />
          </div>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <div className="seg-track">
            {([
              ['all', 'All'],
              ['shutdown', 'Shutdowns'],
              ['note', 'Notes'],
              ['excuse', 'Excuses'],
              ['relapse', 'Relapses'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setJournalFilter(id)}
                className={cn('seg-pill px-3.5 py-1 whitespace-nowrap', journalFilter === id && 'seg-pill-active')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredJournal.length === 0 ? (
          <div className="py-8 text-center text-[12.5px] text-[var(--text-muted)]">
            No matching entries.
          </div>
        ) : (
          <div className="os-list max-h-[380px] overflow-y-auto pr-1 border-t border-[var(--hairline)]">
            {filteredJournal.slice(0, 30).map((entry) => {
              const dotColor =
                entry.kind === 'shutdown'
                  ? 'var(--sky)'
                  : entry.kind === 'note'
                  ? 'var(--accent)'
                  : entry.kind === 'excuse'
                  ? 'var(--amber)'
                  : 'var(--danger)';
              return (
                <article
                  key={entry.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
                      <span className="text-[13px] font-medium truncate">{entry.title}</span>
                      <span className="text-[10.5px] text-[var(--text-muted)] capitalize">{entry.kind}</span>
                    </div>
                    <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed pl-3.5 break-words">
                      {entry.body}
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0 pl-3.5 sm:pl-0">
                    <div className="text-[11px] font-mono-num text-[var(--text-secondary)]">
                      {formatReadableDate(entry.date)}
                    </div>
                    <div className="text-[10.5px] font-mono-num text-[var(--text-muted)]">
                      {entry.meta}
                    </div>
                  </div>
                </article>
              );
            })}
            {filteredJournal.length > 30 && (
              <p className="text-[11px] text-[var(--text-muted)] text-center pt-3 font-mono-num">
                Showing latest 30 of {filteredJournal.length}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

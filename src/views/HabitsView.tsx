import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Flame,
  Pause,
  Pencil,
  Play,
  Plus,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { getHabitColorHex, type Habit } from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { MiniHeatmap } from '../components/MiniHeatmap';
import { DayAuditModal } from '../components/DayAuditModal';
import { computeHabitStats, getViceCleanMs } from '../utils/engine';
import { getNextMilestone, projectAutomaticityDate } from '../utils/coach';
import { DAY_NAMES_SHORT, formatCleanDuration, formatReadableDate } from '../utils/dates';
import { cn } from '../utils/cn';

interface HabitsViewProps {
  onOpenHabitModal: (mode: 'build' | 'vice', existing?: Habit) => void;
}

type FilterKey = 'all' | 'build' | 'vice' | 'paused' | 'archived';

export function HabitsView({ onOpenHabitModal }: HabitsViewProps) {
  const { data, today, toggleArchiveHabit, togglePauseHabit } = useAppState();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [auditTarget, setAuditTarget] = useState<{ habit: Habit; date: string } | null>(null);

  const goalMap = useMemo(() => new Map(data.goals.map((g) => [g.id, g])), [data.goals]);

  const counts = useMemo(() => {
    const active = data.habits.filter((h) => !h.archived);
    const build = active.filter((h) => h.mode === 'build' && !h.paused);
    const vice = active.filter((h) => h.mode === 'vice' && !h.paused);
    const paused = active.filter((h) => h.paused);
    const archived = data.habits.filter((h) => h.archived);
    const freezesBanked = build.reduce(
      (sum, h) => sum + computeHabitStats(data, h, today).availableFreezes,
      0
    );
    const avgStrength =
      build.length > 0
        ? Math.round(
            build.reduce((s, h) => s + computeHabitStats(data, h, today).habitStrength, 0) /
              build.length
          )
        : 0;
    const totalVotes = active.reduce(
      (s, h) => s + computeHabitStats(data, h, today).identityVotes,
      0
    );
    return {
      all: active.length,
      build: build.length,
      vice: vice.length,
      paused: paused.length,
      archived: archived.length,
      freezesBanked,
      avgStrength,
      totalVotes,
    };
  }, [data, today]);

  const filtered = useMemo(() => {
    return data.habits.filter((h) => {
      if (filter === 'archived') return h.archived;
      if (h.archived) return false;
      if (filter === 'paused') return Boolean(h.paused);
      if (filter === 'all') return true;
      return h.mode === filter;
    });
  }, [data.habits, filter]);

  const formatSchedule = (h: Habit): string => {
    if (h.mode === 'vice') return 'Clean clock';
    if (h.scheduleType === 'daily') return 'Daily';
    if (h.scheduleType === 'weekly_target') return `${h.weeklyTarget}x / wk`;
    return h.weekdays.map((d) => DAY_NAMES_SHORT[d]).join(', ');
  };

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-[var(--text-muted)]">Tap any square to audit past days</p>
          <h1 className="text-[30px] sm:text-[36px] font-semibold tracking-[-0.04em] leading-[1.08] mt-1">
            Habits
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenHabitModal('vice')}
            className="os-btn-secondary px-4 py-2 text-[12.5px] inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--danger)]" />
            Vice
          </button>
          <button
            type="button"
            onClick={() => onOpenHabitModal('build')}
            className="os-btn-primary px-4 py-2 text-[12.5px] inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Habit
          </button>
        </div>
      </header>

      {/* Open Floating Metrics — Zero outer box soup */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 px-1 pb-6 border-b border-[var(--hairline)]">
        <div>
          <div className="text-[11.5px] text-[var(--text-muted)]">Avg strength</div>
          <div className="display-num text-[38px] sm:text-[44px] mt-2 text-[var(--accent)]">
            {counts.avgStrength}
            <span className="text-[16px] text-[var(--text-muted)] ml-0.5">%</span>
          </div>
        </div>
        <div>
          <div className="text-[11.5px] text-[var(--text-muted)]">Identity votes</div>
          <div className="display-num text-[38px] sm:text-[44px] mt-2">{counts.totalVotes}</div>
        </div>
        <div>
          <div className="text-[11.5px] text-[var(--text-muted)]">Freezes banked</div>
          <div className="display-num text-[38px] sm:text-[44px] mt-2 text-[var(--freeze)]">{counts.freezesBanked}</div>
        </div>
        <div>
          <div className="text-[11.5px] text-[var(--text-muted)]">Active trackers</div>
          <div className="display-num text-[38px] sm:text-[44px] mt-2">{counts.build + counts.vice}</div>
        </div>
      </div>

      {/* Frosted Segmented Filter */}
      <div className="overflow-x-auto -mx-1 px-1">
        <div className="seg-track">
          {([
            { id: 'all', label: `All ${counts.all}` },
            { id: 'build', label: `Build ${counts.build}` },
            { id: 'vice', label: `Vices ${counts.vice}` },
            { id: 'paused', label: `Paused ${counts.paused}` },
            { id: 'archived', label: `Archived ${counts.archived}` },
          ] as { id: FilterKey; label: string }[]).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={cn(
                'seg-pill px-3.5 py-1.5 whitespace-nowrap',
                filter === f.id && 'seg-pill-active'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="os-card p-12 text-center">
          <p className="text-[13px] text-[var(--text-muted)]">No trackers in this view.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filtered.map((h) => {
            const stats = computeHabitStats(data, h, today);
            const clean = h.mode === 'vice' ? getViceCleanMs(data, h) : null;
            const goal = h.goalId ? goalMap.get(h.goalId) : undefined;
            const hex = getHabitColorHex(h.color);
            const proj = projectAutomaticityDate(data, h, today);
            const milestone = getNextMilestone(stats.currentStreak);

            return (
              <article
                key={h.id}
                className={cn('group os-card os-card-hover p-6 flex flex-col gap-5', h.paused && 'opacity-70')}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: hex, boxShadow: `0 0 10px ${hex}` }}
                      />
                      <h2 className="text-[17px] font-medium tracking-[-0.02em] truncate">{h.title}</h2>
                      {h.paused && (
                        <span className="text-[10.5px] font-medium text-[var(--amber)]">Paused</span>
                      )}
                      {stats.neverMissTwice && (
                        <span className="nmt-badge px-2 py-0.5 rounded-full text-[9.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap">
                          <AlertTriangle className="w-2.5 h-2.5" /> NMT
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-[var(--text-muted)] pl-4 truncate">
                      {formatSchedule(h)}
                      {h.mode === 'build' && h.type !== 'binary' ? ` · ${h.target} ${h.unit}` : ''}
                      {goal ? ` · ${goal.title}` : ''}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="display-num text-[32px]" style={{ color: hex }}>
                      {h.mode === 'vice' && clean ? formatCleanDuration(clean.cleanMs) : `${stats.habitStrength}%`}
                    </div>
                    <div className="flex items-center justify-end gap-0.5 mt-1 opacity-75 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => togglePauseHabit(h.id)}
                        title={h.paused ? 'Resume' : 'Pause safely'}
                        aria-label={h.paused ? `Resume ${h.title}` : `Pause ${h.title}`}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]"
                      >
                        {h.paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenHabitModal(h.mode, h)}
                        aria-label={`Edit ${h.title}`}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleArchiveHabit(h.id)}
                        aria-label={h.archived ? `Restore ${h.title}` : `Archive ${h.title}`}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]"
                      >
                        {h.archived ? <ArchiveRestore className="w-3 h-3" /> : <Archive className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Borderless HabitKit Squircle Matrix directly on card surface */}
                <MiniHeatmap
                  data={data}
                  habit={h}
                  today={today}
                  weeksCount={16}
                  onSelectDate={(d) => setAuditTarget({ habit: h, date: d })}
                />

                {h.identityStatement && (
                  <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                    “{h.identityStatement}”
                  </p>
                )}

                {/* Whisper-clean bottom telemetry strip */}
                <div className="pt-4 mt-auto border-t border-[var(--hairline)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5 font-mono-num">
                      <Flame className="w-3.5 h-3.5 text-[var(--amber)]" />
                      <strong className="text-[var(--text)] font-medium">{stats.currentStreak}d</strong>
                      <span>best {stats.bestStreak}d</span>
                    </span>
                    <span className="font-mono-num">
                      {proj.reached ? (
                        <span style={{ color: hex }}>Automaticity locked</span>
                      ) : (
                        <>75% in ~{proj.daysAway}d ({formatReadableDate(proj.targetDate)})</>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[10.5px] text-[var(--text-muted)]">
                    <div className="flex-1 h-[3px] rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${milestone.progressPct}%`, backgroundColor: hex }}
                      />
                    </div>
                    <span className="font-mono-num shrink-0">
                      {milestone.remaining}d to {milestone.target}d
                    </span>
                    {h.mode === 'build' && (
                      <span className="inline-flex items-center gap-1 font-mono-num shrink-0">
                        {stats.availableFreezes >= 1 ? (
                          <ShieldCheck className="w-3 h-3 text-[var(--freeze)]" />
                        ) : (
                          <Shield className="w-3 h-3 opacity-50" />
                        )}
                        {stats.availableFreezes >= 1 ? '1' : `${stats.daysTowardFreeze}/14`}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {auditTarget && (
        <DayAuditModal
          habit={auditTarget.habit}
          date={auditTarget.date}
          onClose={() => setAuditTarget(null)}
        />
      )}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { getHabitColorHex, type AppData, type Habit } from '../types/models';
import { addDays, formatMonthShort, formatReadableDate, getDayOfWeek } from '../utils/dates';
import { computeDailyScore, getHabitLog } from '../utils/engine';

interface HeatmapProps {
  data: AppData;
  today: string;
  selectedHabitId: string;
  onSelectHabit: (id: string) => void;
}

interface CellInfo {
  date: string;
  level: 0 | 1 | 2 | 3 | 4;
  special?: 'miss' | 'floor' | 'freeze' | 'relapse';
  summary: string;
}

export function Heatmap({ data, today, selectedHabitId, onSelectHabit }: HeatmapProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState<CellInfo | null>(null);
  const activeHabits = useMemo(
    () => data.habits.filter((h) => !h.archived),
    [data.habits]
  );

  const selectedHabit: Habit | undefined = activeHabits.find((h) => h.id === selectedHabitId);

  const { weeks, monthLabels } = useMemo(() => {
    const todayDow = getDayOfWeek(today);
    const endOfGrid = addDays(today, 6 - todayDow);
    const startOfGrid = addDays(endOfGrid, -52 * 7 - 6);

    const cols: CellInfo[][] = [];
    const labels: { col: number; text: string }[] = [];
    let lastMonth = '';

    for (let w = 0; w < 53; w++) {
      const week: CellInfo[] = [];
      for (let d = 0; d < 7; d++) {
        const date = addDays(startOfGrid, w * 7 + d);
        if (d === 0) {
          const m = formatMonthShort(date);
          const prevLabel = labels[labels.length - 1];
          if (m !== lastMonth && (!prevLabel || w - prevLabel.col >= 3)) {
            labels.push({ col: w, text: m });
            lastMonth = m;
          }
        }
        if (date > today) {
          week.push({ date, level: 0, summary: `${formatReadableDate(date)} · Upcoming` });
          continue;
        }

        if (!selectedHabit) {
          const b = computeDailyScore(data, date);
          if (b.possible === 0) {
            week.push({ date, level: 0, summary: `${formatReadableDate(date)} · No tracked items` });
          } else {
            const level: 0 | 1 | 2 | 3 | 4 =
              b.score >= 90 ? 4 : b.score >= 70 ? 3 : b.score >= 45 ? 2 : b.score > 0 ? 1 : 0;
            week.push({
              date,
              level,
              summary: `${formatReadableDate(date)} · ${b.score}% (${b.habitsFull} full, ${b.habitsFloor} floor, ${b.mitsDone}/${b.mitsTotal} MITs)`,
            });
          }
        } else {
          const log = getHabitLog(data, selectedHabit.id, date);
          if (!log) {
            if (selectedHabit.mode === 'vice' && date >= selectedHabit.createdAt) {
              week.push({ date, level: 3, summary: `${formatReadableDate(date)} · Clean` });
            } else {
              week.push({ date, level: 0, summary: `${formatReadableDate(date)} · Unlogged` });
            }
          } else if (log.status === 'full') {
            week.push({
              date,
              level: 4,
              summary: `${formatReadableDate(date)} · Full win (${log.value || selectedHabit.target} ${selectedHabit.unit})`,
            });
          } else if (log.status === 'floor') {
            week.push({
              date,
              level: 2,
              special: 'floor',
              summary: `${formatReadableDate(date)} · Floor win (${log.value} ${selectedHabit.unit})`,
            });
          } else if (log.status === 'freeze') {
            week.push({
              date,
              level: 1,
              special: 'freeze',
              summary: `${formatReadableDate(date)} · Streak Freeze used`,
            });
          } else if (log.status === 'relapse') {
            week.push({
              date,
              level: 1,
              special: 'relapse',
              summary: `${formatReadableDate(date)} · Relapse (${log.relapseTrigger ?? 'Unspecified'})`,
            });
          } else {
            week.push({
              date,
              level: 1,
              special: 'miss',
              summary: `${formatReadableDate(date)} · Missed (${log.missReason ?? 'Untagged'})`,
            });
          }
        }
      }
      cols.push(week);
    }

    return { weeks: cols, monthLabels: labels };
  }, [data, today, selectedHabit]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
  }, [selectedHabitId]);

  const cellBg = (cell: CellInfo): string => {
    if (cell.special === 'miss' || cell.special === 'relapse') return 'var(--heat-miss)';
    if (cell.special === 'floor') return 'var(--heat-floor)';
    if (cell.special === 'freeze') return 'var(--freeze-soft)';
    if (selectedHabit && cell.level >= 3) return getHabitColorHex(selectedHabit.color);
    return `var(--heat-${cell.level})`;
  };

  return (
    <div className="os-card p-6 sm:p-7 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-[16px] font-medium tracking-[-0.02em]">365-Day Consistency</h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {hovered ? hovered.summary : 'Hover or tap any day to inspect execution.'}
          </p>
        </div>

        <select
          aria-label="Filter heatmap by habit"
          value={selectedHabitId}
          onChange={(e) => onSelectHabit(e.target.value)}
          className="os-input px-3.5 py-2 text-xs rounded-full max-w-full sm:max-w-[230px]"
        >
          <option value="all">All Execution Intensity</option>
          {activeHabits.map((h) => (
            <option key={h.id} value={h.id}>
              {h.mode === 'vice' ? 'Vice: ' : ''}{h.title}
            </option>
          ))}
        </select>
      </div>

      <div ref={scrollRef} className="overflow-x-auto pb-1 -mx-1 px-1">
        <div className="inline-block min-w-max">
          <div className="flex pl-7 mb-1.5 relative h-4">
            {monthLabels.map((m, idx) => (
              <span
                key={`${m.text}-${idx}`}
                className="text-[10px] text-[var(--text-muted)] absolute"
                style={{ left: `${28 + m.col * 14.5}px` }}
              >
                {m.text}
              </span>
            ))}
          </div>

          <div className="flex gap-1.5">
            <div className="flex flex-col justify-between text-[9.5px] text-[var(--text-muted)] py-[2px] w-5 shrink-0">
              <span>&nbsp;</span>
              <span>M</span>
              <span>&nbsp;</span>
              <span>W</span>
              <span>&nbsp;</span>
              <span>F</span>
              <span>&nbsp;</span>
            </div>

            <div className="flex gap-[3.5px]">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-[3.5px]">
                  {week.map((cell) => (
                    <button
                      key={cell.date}
                      type="button"
                      onMouseEnter={() => setHovered(cell)}
                      onFocus={() => setHovered(cell)}
                      onClick={() => setHovered(cell)}
                      aria-label={cell.summary}
                      className="w-[11px] h-[11px] rounded-[3.5px] transition-transform duration-150 hover:scale-125 focus:scale-125 focus:outline-none"
                      style={{
                        backgroundColor: cellBg(cell),
                        boxShadow: cell.date === today ? '0 0 0 1.5px var(--text)' : undefined,
                        opacity: cell.date > today ? 0.22 : 1,
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)] pt-3 border-t border-[var(--hairline)]">
        <div className="flex items-center gap-3.5">
          {selectedHabit && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: 'var(--heat-floor)' }} />
                Floor
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: 'var(--heat-miss)' }} />
                {selectedHabit.mode === 'vice' ? 'Relapse' : 'Miss'}
              </span>
              {selectedHabit.mode === 'build' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: 'var(--freeze-soft)' }} />
                  Freeze
                </span>
              )}
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((lv) => (
            <span
              key={lv}
              className="w-2.5 h-2.5 rounded-[3px]"
              style={{ backgroundColor: `var(--heat-${lv})` }}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}

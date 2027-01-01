import { useMemo } from 'react';
import type { AppData, Habit } from '../types/models';
import { getHabitColorHex } from '../types/models';
import { addDays, getDayOfWeek } from '../utils/dates';
import { getHabitLog } from '../utils/engine';

interface MiniHeatmapProps {
  data: AppData;
  habit: Habit;
  today: string;
  weeksCount?: number;
  onSelectDate?: (date: string) => void;
}

/**
 * Refined 2026 HabitKit squircle matrix sitting directly on velvet tonal canvas.
 */
export function MiniHeatmap({
  data,
  habit,
  today,
  weeksCount = 16,
  onSelectDate,
}: MiniHeatmapProps) {
  const hex = getHabitColorHex(habit.color);

  const columns = useMemo(() => {
    const todayDow = getDayOfWeek(today);
    const endOfGrid = addDays(today, 6 - todayDow);
    const startOfGrid = addDays(endOfGrid, -(weeksCount - 1) * 7 - 6);

    const cols: Array<Array<{ date: string; bg: string; opacity: number; ring?: string; label: string }>> = [];

    for (let w = 0; w < weeksCount; w++) {
      const col = [];
      for (let d = 0; d < 7; d++) {
        const date = addDays(startOfGrid, w * 7 + d);
        if (date > today) {
          col.push({ date, bg: 'var(--heat-0)', opacity: 0.25, label: `${date}: upcoming` });
          continue;
        }
        const log = getHabitLog(data, habit.id, date);
        if (habit.mode === 'vice') {
          if (log?.status === 'relapse') {
            col.push({
              date,
              bg: 'rgba(251, 113, 133, 0.8)',
              opacity: 1,
              label: `${date}: Relapse (${log.relapseTrigger ?? 'Unspecified'})`,
            });
          } else if (date >= habit.createdAt) {
            col.push({ date, bg: hex, opacity: 0.86, label: `${date}: Clean` });
          } else {
            col.push({ date, bg: 'var(--heat-0)', opacity: 0.55, label: `${date}: not started` });
          }
          continue;
        }

        if (log?.status === 'full') {
          col.push({
            date,
            bg: hex,
            opacity: 0.94,
            label: `${date}: Full win${log.note ? ` — ${log.note}` : ''}`,
          });
        } else if (log?.status === 'floor') {
          col.push({
            date,
            bg: hex,
            opacity: 0.42,
            label: `${date}: Floor win${log.note ? ` — ${log.note}` : ''}`,
          });
        } else if (log?.status === 'freeze') {
          col.push({
            date,
            bg: '#7bb2ff',
            opacity: 0.65,
            label: `${date}: Streak Freeze`,
          });
        } else if (log?.status === 'missed') {
          col.push({
            date,
            bg: 'rgba(251, 113, 133, 0.26)',
            opacity: 1,
            label: `${date}: Missed${log.missReason ? ` (${log.missReason})` : ''}`,
          });
        } else {
          col.push({
            date,
            bg: 'var(--heat-0)',
            opacity: 1,
            ring: date === today ? `0 0 0 1.4px ${hex}` : undefined,
            label: `${date}: unlogged (tap to audit)`,
          });
        }
      }
      cols.push(col);
    }
    return cols;
  }, [data, habit, today, weeksCount, hex]);

  return (
    <div className="overflow-x-auto pb-0.5">
      <div className="inline-flex gap-[4px] min-w-max">
        {columns.map((col, wIdx) => (
          <div key={wIdx} className="flex flex-col gap-[4px]">
            {col.map((cell) => {
              const clickable = Boolean(onSelectDate) && cell.date <= today;
              return clickable ? (
                <button
                  key={cell.date}
                  type="button"
                  title={cell.label}
                  aria-label={cell.label}
                  onClick={() => onSelectDate?.(cell.date)}
                  className="w-[11px] h-[11px] rounded-[3.5px] transition-transform duration-150 hover:scale-135 focus:scale-135 cursor-pointer"
                  style={{
                    backgroundColor: cell.bg,
                    opacity: cell.opacity,
                    boxShadow: cell.ring,
                  }}
                />
              ) : (
                <div
                  key={cell.date}
                  title={cell.label}
                  className="w-[11px] h-[11px] rounded-[3.5px]"
                  style={{
                    backgroundColor: cell.bg,
                    opacity: cell.opacity,
                    boxShadow: cell.ring,
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

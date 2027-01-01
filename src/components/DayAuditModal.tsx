import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Check, Shield, Trash2, X } from 'lucide-react';
import {
  MISS_REASONS,
  getHabitColorHex,
  type Habit,
  type HabitLogStatus,
  type MissReason,
} from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { formatReadableDate } from '../utils/dates';
import { getHabitLog } from '../utils/engine';

interface DayAuditModalProps {
  habit: Habit;
  date: string;
  onClose: () => void;
}

/**
 * Click any heatmap tile to inspect, edit, or backfill any past day's execution record.
 */
export function DayAuditModal({ habit, date, onClose }: DayAuditModalProps) {
  const { data, setHabitStatus, clearHabitLog } = useAppState();
  const existing = getHabitLog(data, habit.id, date);
  const hex = getHabitColorHex(habit.color);

  const [status, setStatus] = useState<HabitLogStatus | 'none'>(existing?.status ?? 'none');
  const [value, setValue] = useState<number>(existing?.value ?? habit.target);
  const [missReason, setMissReason] = useState<MissReason>(existing?.missReason ?? 'Poor Planning');
  const [note, setNote] = useState(existing?.note ?? '');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'none') {
      clearHabitLog(habit.id, date);
    } else {
      setHabitStatus(habit.id, date, status, {
        value: habit.type === 'binary' ? 1 : Math.max(0, Number(value) || 0),
        missReason: status === 'missed' ? missReason : undefined,
        note: note.trim() || undefined,
      });
    }
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Audit ${habit.title} on ${date}`}
    >
      <div
        className="w-full sm:max-w-sm os-modal rounded-t-[24px] sm:rounded-[22px] p-5 pb-7 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span
              className="p-2 rounded-lg"
              style={{
                backgroundColor: `color-mix(in srgb, ${hex} 16%, transparent)`,
                color: hex,
              }}
            >
              <Calendar className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold">{habit.title}</h3>
              <p className="text-xs font-mono-num text-[var(--text-muted)]">
                {formatReadableDate(date)} ({date})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close day audit"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {habit.mode === 'vice' ? (
            <div className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-xs text-[var(--text-secondary)]">
              {existing?.status === 'relapse'
                ? `Relapse logged (${existing.relapseTrigger ?? 'Unspecified'}). You can clear it below if logged in error.`
                : 'Clean day recorded. No relapse events logged on this date.'}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'full', label: 'Full', color: hex },
                  { id: 'floor', label: 'Floor', color: '#f59e0b' },
                  { id: 'missed', label: 'Miss', color: '#fb7185' },
                  { id: 'freeze', label: 'Freeze', color: '#60a5fa' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatus(opt.id)}
                  className="py-2 rounded-xl border text-xs font-semibold transition-all"
                  style={
                    status === opt.id
                      ? {
                          color: opt.color,
                          borderColor: opt.color,
                          backgroundColor: `color-mix(in srgb, ${opt.color} 15%, transparent)`,
                        }
                      : { borderColor: 'var(--border)', color: 'var(--text-secondary)' }
                  }
                >
                  {opt.id === 'freeze' && <Shield className="w-3 h-3 inline mr-0.5" />}
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {habit.mode === 'build' && habit.type !== 'binary' && (status === 'full' || status === 'floor') && (
            <label className="block">
              <span className="text-xs text-[var(--text-secondary)] block mb-1">
                Logged Value ({habit.unit})
              </span>
              <input
                type="number"
                min={0}
                value={value}
                onChange={(e) => setValue(Number(e.target.value))}
                className="os-input w-full px-3 py-2 text-xs font-mono-num"
              />
            </label>
          )}

          {habit.mode === 'build' && status === 'missed' && (
            <div>
              <span className="text-xs text-[var(--text-secondary)] block mb-1.5">Excuse Tag</span>
              <div className="grid grid-cols-2 gap-1.5">
                {MISS_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setMissReason(r)}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold ${
                      missReason === r
                        ? 'border-[var(--danger-ring)] bg-[var(--danger-soft)] text-[var(--danger)]'
                        : 'border-[var(--border)] text-[var(--text-muted)]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="block">
            <span className="text-xs text-[var(--text-secondary)] block mb-1">Context Note</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional memory or lesson from this day..."
              className="os-input w-full px-3 py-2 text-xs"
            />
          </label>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--hairline)]">
            {existing ? (
              <button
                type="button"
                onClick={() => {
                  clearHabitLog(habit.id, date);
                  onClose();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs text-[var(--danger)] hover:bg-[var(--danger-soft)]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="os-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              Save Day
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

import { useEffect, useState } from 'react';
import { CheckSquare, Inbox, Target, Repeat, X } from 'lucide-react';
import {
  GOAL_COLORS,
  TIME_BLOCKS,
  type GoalColor,
  type TimeBlockSlot,
} from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { addDays } from '../utils/dates';

interface QuickAddModalProps {
  onClose: () => void;
  onOpenFullHabitModal: (mode: 'build' | 'vice') => void;
}

type QuickKind = 'mit' | 'inbox' | 'goal' | 'habit';

export function QuickAddModal({ onClose, onOpenFullHabitModal }: QuickAddModalProps) {
  const { data, today, addMIT, addInboxItem, addGoal } = useAppState();
  const activeGoals = data.goals.filter((g) => g.status === 'active');
  const todayMitCount = data.mits.filter((m) => m.date === today).length;
  const tomorrow = addDays(today, 1);
  const tomorrowMitCount = data.mits.filter((m) => m.date === tomorrow).length;

  const [kind, setKind] = useState<QuickKind>(todayMitCount < 3 ? 'mit' : 'inbox');
  const [text, setText] = useState('');
  const [goalId, setGoalId] = useState('');
  const [targetDate, setTargetDate] = useState(todayMitCount < 3 ? today : tomorrow);
  const [timeBlock, setTimeBlock] = useState<string>('');
  const [why, setWhy] = useState('');
  const [metricLabel, setMetricLabel] = useState('');
  const [color, setColor] = useState<GoalColor>('emerald');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (kind === 'mit') {
      const ok = addMIT(text, {
        date: targetDate,
        goalId: goalId || null,
        timeBlock: (timeBlock as TimeBlockSlot) || null,
      });
      if (ok) onClose();
    } else if (kind === 'inbox') {
      addInboxItem(text, goalId || null);
      onClose();
    } else if (kind === 'goal') {
      const ok = addGoal({
        title: text.trim(),
        why: why.trim() || 'Non-negotiable 90-day focus.',
        metricLabel: metricLabel.trim() || '90-day execution',
        targetDays: 90,
        startDate: today,
        color,
      });
      if (ok) onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick Add"
    >
      <div
        className="w-full sm:max-w-md os-modal rounded-t-[24px] sm:rounded-[22px] p-5 pb-7 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Quick Capture</h2>
            <kbd className="hidden sm:inline px-1.5 py-0.5 text-[10px] font-mono-num rounded border border-[var(--border)] text-[var(--text-muted)]">
              N
            </kbd>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] mb-4">
          {[
            { id: 'mit', label: 'MIT', icon: CheckSquare },
            { id: 'inbox', label: 'Dump', icon: Inbox },
            { id: 'habit', label: 'Habit', icon: Repeat },
            { id: 'goal', label: 'Goal', icon: Target },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setKind(id as QuickKind)}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                kind === id
                  ? 'bg-[var(--card)] text-[var(--text)] border border-[var(--border)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {kind === 'habit' ? (
          <div className="grid grid-cols-2 gap-2.5 py-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullHabitModal('build');
              }}
              className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:border-[var(--emerald)] text-left transition-colors"
            >
              <div className="text-sm font-semibold text-[var(--emerald)] mb-1">Build Habit</div>
              <p className="text-xs text-[var(--text-secondary)]">
                Binary, quantitative, or timed daily action.
              </p>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullHabitModal('vice');
              }}
              className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:border-[var(--danger)] text-left transition-colors"
            >
              <div className="text-sm font-semibold text-[var(--danger)] mb-1">Quit Vice</div>
              <p className="text-xs text-[var(--text-secondary)]">
                Clean streak clock with trigger relapse log.
              </p>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              autoFocus
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                kind === 'mit'
                  ? 'Single non-negotiable outcome...'
                  : kind === 'inbox'
                  ? 'Dump stray task or thought...'
                  : '90-day North Star Goal title...'
              }
              className="os-input w-full px-3.5 py-2.5 text-sm"
            />

            {kind === 'mit' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTargetDate(today)}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold ${
                      targetDate === today
                        ? 'border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald)]'
                        : 'border-[var(--border)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Today ({todayMitCount}/3)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetDate(tomorrow)}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold ${
                      targetDate === tomorrow
                        ? 'border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald)]'
                        : 'border-[var(--border)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Tomorrow ({tomorrowMitCount}/3)
                  </button>
                </div>
                <select
                  value={timeBlock}
                  onChange={(e) => setTimeBlock(e.target.value)}
                  className="os-input w-full px-3 py-2 text-xs"
                >
                  <option value="">No time block</option>
                  {TIME_BLOCKS.map((tb) => (
                    <option key={tb.id} value={tb.id}>
                      {tb.label} ({tb.window})
                    </option>
                  ))}
                </select>
              </>
            )}

            {kind === 'goal' && (
              <>
                <p className="text-xs text-[var(--text-muted)]">
                  Active goals: {activeGoals.length}/3 hard cap. Progress updates automatically from linked habits &amp; MITs.
                </p>
                <input
                  type="text"
                  value={why}
                  onChange={(e) => setWhy(e.target.value)}
                  placeholder="Why this matters (1 crisp line)..."
                  className="os-input w-full px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={metricLabel}
                  onChange={(e) => setMetricLabel(e.target.value)}
                  placeholder="Target label (e.g., 100 deep-work hrs)..."
                  className="os-input w-full px-3 py-2 text-xs"
                />
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--text-secondary)]">Accent:</span>
                  {GOAL_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setColor(c.id)}
                      aria-label={c.label}
                      className={`w-6 h-6 rounded-full border-2 ${
                        color === c.id ? 'border-[var(--text)] scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </>
            )}

            {kind !== 'goal' && activeGoals.length > 0 && (
              <select
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="os-input w-full px-3 py-2 text-xs"
              >
                <option value="">Optional: link to North Star Goal</option>
                {activeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="os-btn-secondary px-4 py-2 text-xs">
                Cancel
              </button>
              <button
                type="submit"
                disabled={kind === 'goal' && activeGoals.length >= 3}
                className="os-btn-primary px-4 py-2 text-xs"
              >
                {kind === 'mit' ? 'Lock MIT' : kind === 'inbox' ? 'Capture' : 'Lock 90d Goal'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

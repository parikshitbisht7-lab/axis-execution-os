import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  HABIT_COLORS,
  TIME_BLOCKS,
  type Habit,
  type HabitColor,
  type HabitMode,
  type HabitType,
  type ScheduleType,
  type TimeBlockSlot,
} from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { DAY_NAMES_SHORT } from '../utils/dates';

interface HabitModalProps {
  existing?: Habit;
  defaultMode?: HabitMode;
  onClose: () => void;
}

export function HabitModal({ existing, defaultMode = 'build', onClose }: HabitModalProps) {
  const { data, addHabit, updateHabit, deleteHabit } = useAppState();
  const activeGoals = data.goals.filter((g) => g.status === 'active');

  const [mode, setMode] = useState<HabitMode>(existing?.mode ?? defaultMode);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [type, setType] = useState<HabitType>(existing?.type ?? 'binary');
  const [target, setTarget] = useState<number>(existing?.target ?? 1);
  const [unit, setUnit] = useState(existing?.unit ?? 'done');
  const [color, setColor] = useState<HabitColor>(existing?.color ?? (defaultMode === 'vice' ? 'rose' : 'emerald'));
  const [identityStatement, setIdentityStatement] = useState(existing?.identityStatement ?? '');
  const [savedMinutesPerDay, setSavedMinutesPerDay] = useState<number>(existing?.savedMinutesPerDay ?? 30);
  const [savedCostPerDay, setSavedCostPerDay] = useState<number>(existing?.savedCostPerDay ?? 0);
  const [cueTrigger, setCueTrigger] = useState(existing?.cueTrigger ?? '');
  const [cueAction, setCueAction] = useState(existing?.cueAction ?? '');
  const [floorDescription, setFloorDescription] = useState(existing?.floorDescription ?? '');
  const [scheduleType, setScheduleType] = useState<ScheduleType>(existing?.scheduleType ?? 'daily');
  const [weekdays, setWeekdays] = useState<number[]>(existing?.weekdays ?? [1, 2, 3, 4, 5]);
  const [weeklyTarget, setWeeklyTarget] = useState<number>(existing?.weeklyTarget ?? 4);
  const [goalId, setGoalId] = useState<string>(existing?.goalId ?? '');
  const [timeBlock, setTimeBlock] = useState<string>(existing?.timeBlock ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleTypeChange = (nextType: HabitType) => {
    setType(nextType);
    if (nextType === 'binary') {
      setTarget(1);
      setUnit('done');
    } else if (nextType === 'quantitative' && target <= 1) {
      setTarget(30);
      setUnit('pages');
    } else if (nextType === 'timed') {
      if (target <= 1) setTarget(25);
      setUnit('min');
    }
  };

  const toggleWeekday = (dow: number) => {
    setWeekdays((prev) =>
      prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow].sort()
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const payload = {
      title: cleanTitle,
      mode,
      type: mode === 'vice' ? ('binary' as HabitType) : type,
      target: mode === 'vice' ? 1 : type === 'binary' ? 1 : Math.max(1, Number(target) || 1),
      unit: mode === 'vice' ? 'clean' : unit.trim() || (type === 'timed' ? 'min' : 'reps'),
      color,
      identityStatement: identityStatement.trim() || undefined,
      savedMinutesPerDay: mode === 'vice' ? Math.max(0, Number(savedMinutesPerDay) || 0) : undefined,
      savedCostPerDay: mode === 'vice' ? Math.max(0, Number(savedCostPerDay) || 0) : undefined,
      cueTrigger: cueTrigger.trim(),
      cueAction: cueAction.trim() || cleanTitle,
      floorDescription: floorDescription.trim() || `2-min version of ${cleanTitle}`,
      scheduleType: mode === 'vice' ? ('daily' as ScheduleType) : scheduleType,
      weekdays: weekdays.length > 0 ? weekdays : [1, 2, 3, 4, 5],
      weeklyTarget: Math.max(1, Math.min(7, weeklyTarget)),
      goalId: goalId || null,
      timeBlock: (timeBlock as TimeBlockSlot) || null,
    };

    if (existing) {
      updateHabit(existing.id, payload);
    } else {
      addHabit(payload);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={existing ? 'Edit habit' : 'New habit or vice'}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto os-modal rounded-t-[24px] sm:rounded-[22px] p-5 sm:p-6 pb-8 animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold tracking-tight">
            {existing ? 'Edit Tracker' : 'New Habit / Quit Vice'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Mode selector */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]">
            <button
              type="button"
              onClick={() => setMode('build')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'build'
                  ? 'bg-[var(--card)] text-[var(--emerald)] border border-[var(--border)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              Build Habit
            </button>
            <button
              type="button"
              onClick={() => setMode('vice')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'vice'
                  ? 'bg-[var(--card)] text-[var(--danger)] border border-[var(--border)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              Quit Vice (Anti-Habit)
            </button>
          </div>

          <div>
            <label htmlFor="habit-title" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              {mode === 'vice' ? 'Vice to Quit' : 'Habit Name'}
            </label>
            <input
              id="habit-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                mode === 'vice' ? 'e.g., Late-Night Doomscrolling' : 'e.g., Morning Deep Work'
              }
              className="os-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          {mode === 'build' && (
            <>
              <div>
                <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Tracking Type
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['binary', 'quantitative', 'timed'] as HabitType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleTypeChange(t)}
                      className={`py-2 px-2 rounded-xl border text-xs font-semibold capitalize transition-colors ${
                        type === t
                          ? 'border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald)]'
                          : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {type !== 'binary' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="habit-target" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      {type === 'timed' ? 'Target Minutes' : 'Daily Target'}
                    </label>
                    <input
                      id="habit-target"
                      type="number"
                      min={1}
                      max={10000}
                      value={target}
                      onChange={(e) => setTarget(Number(e.target.value))}
                      className="os-input w-full px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label htmlFor="habit-unit" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Unit
                    </label>
                    <input
                      id="habit-unit"
                      type="text"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder={type === 'timed' ? 'min' : 'pages, g, reps'}
                      className="os-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Schedule */}
              <div>
                <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Schedule Frequency
                </span>
                <div className="grid grid-cols-3 gap-2 mb-2.5">
                  {[
                    { id: 'daily', label: 'Daily' },
                    { id: 'weekdays', label: 'Weekdays' },
                    { id: 'weekly_target', label: 'X / Week' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setScheduleType(s.id as ScheduleType)}
                      className={`py-2 px-2 rounded-xl border text-xs font-semibold transition-colors ${
                        scheduleType === s.id
                          ? 'border-[var(--text)] bg-[var(--text)] text-[var(--bg)]'
                          : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                {scheduleType === 'weekdays' && (
                  <div className="flex flex-wrap gap-1.5">
                    {DAY_NAMES_SHORT.map((lbl, idx) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => toggleWeekday(idx)}
                        className={`w-10 h-9 rounded-lg border text-xs font-semibold transition-colors ${
                          weekdays.includes(idx)
                            ? 'border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald)]'
                            : 'border-[var(--border)] text-[var(--text-muted)]'
                        }`}
                      >
                        {lbl.slice(0, 2)}
                      </button>
                    ))}
                  </div>
                )}
                {scheduleType === 'weekly_target' && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[var(--text-secondary)]">Times per week:</span>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setWeeklyTarget(n)}
                          className={`w-8 h-8 rounded-lg border text-xs font-mono-num font-semibold ${
                            weeklyTarget === n
                              ? 'border-[var(--emerald)] bg-[var(--emerald-soft)] text-[var(--emerald)]'
                              : 'border-[var(--border)] text-[var(--text-muted)]'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Cue / Stack */}
          <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] space-y-2.5">
            <span className="block text-[11px] font-semibold tracking-wider uppercase text-[var(--text-muted)]">
              Cue / Habit Stack
            </span>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={cueTrigger}
                onChange={(e) => setCueTrigger(e.target.value)}
                placeholder={
                  mode === 'vice' ? 'When [craving trigger]...' : 'After [morning coffee]...'
                }
                className="os-input px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={cueAction}
                onChange={(e) => setCueAction(e.target.value)}
                placeholder={
                  mode === 'vice' ? 'I will [replacement action]...' : 'I will [exact action]...'
                }
                className="os-input px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* HabitKit Personal Color Picker */}
          <div>
            <span className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Grid &amp; Accent Color
            </span>
            <div className="flex flex-wrap gap-2">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  aria-label={c.label}
                  className={`w-7 h-7 rounded-full transition-transform ${
                    color === c.id
                      ? 'scale-110 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--card-solid)]'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          {/* Identity Vote Statement (Atoms-inspired) */}
          <div>
            <label htmlFor="habit-identity" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Identity Statement (Each rep casts 1 vote)
            </label>
            <input
              id="habit-identity"
              type="text"
              value={identityStatement}
              onChange={(e) => setIdentityStatement(e.target.value)}
              placeholder="e.g., I am a builder who ships daily."
              className="os-input w-full px-3.5 py-2 text-xs"
            />
          </div>

          {/* Quit Vice Reclaimed Time & Money (I Am Sober-inspired) */}
          {mode === 'vice' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="vice-mins" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Minutes Saved / Day
                </label>
                <input
                  id="vice-mins"
                  type="number"
                  min={0}
                  max={600}
                  value={savedMinutesPerDay}
                  onChange={(e) => setSavedMinutesPerDay(Number(e.target.value))}
                  className="os-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
              <div>
                <label htmlFor="vice-cost" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Money Saved / Day ({data.settings.currencySymbol || '₹'})
                </label>
                <input
                  id="vice-cost"
                  type="number"
                  min={0}
                  max={100000}
                  value={savedCostPerDay}
                  onChange={(e) => setSavedCostPerDay(Number(e.target.value))}
                  className="os-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
            </div>
          )}

          {/* Minimum Viable Floor */}
          <div>
            <label htmlFor="habit-floor" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              {mode === 'vice' ? 'Emergency Friction Step' : 'Minimum Viable Floor (Bad-Day 2m Version)'}
            </label>
            <input
              id="habit-floor"
              type="text"
              value={floorDescription}
              onChange={(e) => setFloorDescription(e.target.value)}
              placeholder={
                mode === 'vice'
                  ? 'e.g., Put phone in kitchen charger at 10 PM'
                  : 'e.g., Read 1 page / 5 pushups / open editor for 2 min'
              }
              className="os-input w-full px-3.5 py-2 text-xs"
            />
          </div>

          {/* Links */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="habit-goal" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Link North Star Goal
              </label>
              <select
                id="habit-goal"
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="os-input w-full px-3 py-2 text-xs"
              >
                <option value="">No linked goal</option>
                {activeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="habit-block" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Time-Block Slot
              </label>
              <select
                id="habit-block"
                value={timeBlock}
                onChange={(e) => setTimeBlock(e.target.value)}
                className="os-input w-full px-3 py-2 text-xs"
              >
                <option value="">Anytime</option>
                {TIME_BLOCKS.map((tb) => (
                  <option key={tb.id} value={tb.id}>
                    {tb.label} ({tb.window})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
            {existing ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      deleteHabit(existing.id);
                      onClose();
                    }}
                    className="px-3 py-2 rounded-lg bg-[var(--danger)] text-white text-xs font-semibold"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-2 text-xs text-[var(--text-muted)]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="os-btn-secondary px-4 py-2 text-xs">
                Cancel
              </button>
              <button type="submit" className="os-btn-primary px-4 py-2 text-xs">
                {existing ? 'Save Changes' : mode === 'vice' ? 'Add Vice Tracker' : 'Create Habit'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

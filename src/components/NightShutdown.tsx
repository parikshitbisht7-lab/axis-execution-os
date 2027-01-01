import { useEffect, useState } from 'react';
import {
  Check,
  ChevronRight,
  Moon,
  Plus,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { MISS_REASONS, type MissReason } from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { addDays } from '../utils/dates';
import { getHabitLog, isHabitScheduledOn, isHabitWin } from '../utils/engine';

interface NightShutdownProps {
  onClose: () => void;
}

export function NightShutdown({ onClose }: NightShutdownProps) {
  const {
    data,
    today,
    setHabitStatus,
    toggleMIT,
    addMIT,
    deleteMIT,
    saveShutdown,
  } = useAppState();

  const tomorrow = addDays(today, 1);
  const existingShutdown = data.shutdowns[today];

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [energy, setEnergy] = useState(existingShutdown?.energyRating ?? 7);
  const [focus, setFocus] = useState(existingShutdown?.focusRating ?? 7);
  const [takeaway, setTakeaway] = useState(existingShutdown?.takeaway ?? '');
  const [newTomorrowMit, setNewTomorrowMit] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const scheduledBuildHabits = data.habits.filter(
    (h) => !h.archived && h.mode === 'build' && isHabitScheduledOn(h, today, data)
  );
  const unloggedHabits = scheduledBuildHabits.filter((h) => !getHabitLog(data, h.id, today));
  const missedHabits = scheduledBuildHabits.filter(
    (h) => getHabitLog(data, h.id, today)?.status === 'missed'
  );
  const todayMits = data.mits.filter((m) => m.date === today);
  const tomorrowMits = data.mits.filter((m) => m.date === tomorrow);

  const handleFinish = () => {
    // Auto-mark any still-unlogged habits as missed so tomorrow's NMT stays brutally honest
    saveShutdown({
      date: today,
      energyRating: energy,
      focusRating: focus,
      takeaway,
      lockedTomorrowMitIds: tomorrowMits.map((m) => m.id),
    });
    onClose();
  };

  const handleAddTomorrowMit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTomorrowMit.trim()) return;
    if (addMIT(newTomorrowMit, { date: tomorrow })) {
      setNewTomorrowMit('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[78] flex items-end sm:items-center justify-end bg-black/70 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="2-Minute Night Shutdown Ritual"
    >
      <div
        className="w-full sm:max-w-lg h-[90vh] sm:h-full os-modal rounded-t-[24px] sm:rounded-none sm:border-y-0 sm:border-r-0 flex flex-col animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-lg bg-[var(--amber-soft)] text-[var(--amber)]">
              <Moon className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold">2-Minute Night Shutdown</h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Close loops cleanly. Step {step} of 4
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Night Shutdown"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stepper bar */}
        <div className="grid grid-cols-4 gap-1 px-5 py-3 border-b border-[var(--border)]">
          {[
            { n: 1, label: 'Finalize' },
            { n: 2, label: 'Excuses' },
            { n: 3, label: 'Audit' },
            { n: 4, label: 'Tomorrow' },
          ].map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => setStep(s.n as 1 | 2 | 3 | 4)}
              className="text-left group"
            >
              <div
                className={`h-1 rounded-full mb-1.5 transition-colors ${
                  step >= s.n ? 'bg-[var(--emerald)]' : 'bg-[var(--surface-subtle)]'
                }`}
              />
              <span
                className={`text-[11px] font-semibold ${
                  step === s.n ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {s.n}. {s.label}
              </span>
            </button>
          ))}
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto p-5 pb-8 space-y-5">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-semibold mb-1">Finalize remaining Habits &amp; MITs</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Close out today with full win, 2-min floor win, or mark missed. No ambiguity.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Today&apos;s Top 3 MITs
                </h4>
                {todayMits.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-2">No MITs logged today.</p>
                ) : (
                  todayMits.map((mit) => (
                    <button
                      key={mit.id}
                      type="button"
                      onClick={() => toggleMIT(mit.id)}
                      className="w-full flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] text-left hover:border-[var(--border-strong)]"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          mit.completed
                            ? 'bg-[var(--emerald)] border-[var(--emerald)] text-black'
                            : 'border-[var(--border-strong)]'
                        }`}
                      >
                        {mit.completed && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </span>
                      <span
                        className={`text-xs font-medium flex-1 ${
                          mit.completed ? 'line-through text-[var(--text-muted)]' : ''
                        }`}
                      >
                        {mit.title}
                      </span>
                    </button>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Unlogged Habits ({unloggedHabits.length})
                </h4>
                {unloggedHabits.length === 0 ? (
                  <div className="p-3 rounded-xl border border-[var(--emerald)]/30 bg-[var(--emerald-soft)] text-xs text-[var(--emerald)] font-medium">
                    Every scheduled habit today is accounted for.
                  </div>
                ) : (
                  unloggedHabits.map((h) => (
                    <div
                      key={h.id}
                      className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-medium truncate">{h.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setHabitStatus(h.id, today, 'full')}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--emerald-soft)] text-[var(--emerald)] text-[11px] font-semibold"
                        >
                          Done
                        </button>
                        <button
                          type="button"
                          onClick={() => setHabitStatus(h.id, today, 'floor')}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--amber-soft)] text-[var(--amber)] text-[11px] font-semibold"
                        >
                          Floor
                        </button>
                        <button
                          type="button"
                          onClick={() => setHabitStatus(h.id, today, 'missed')}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-[11px] font-semibold"
                        >
                          Miss
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {scheduledBuildHabits.filter((h) => isHabitWin(getHabitLog(data, h.id, today)?.status)).length > 0 && (
                <p className="text-xs text-[var(--text-muted)]">
                  {scheduledBuildHabits.filter((h) => isHabitWin(getHabitLog(data, h.id, today)?.status)).length} / {scheduledBuildHabits.length} scheduled habits won today.
                </p>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold mb-1">Tag reasons for missed habits</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Data beats excuses. Every tagged miss feeds your Excuse Breakdown chart.
                </p>
              </div>

              {missedHabits.length === 0 ? (
                <div className="p-4 rounded-xl border border-[var(--emerald)]/30 bg-[var(--emerald-soft)] text-xs text-[var(--emerald)] font-medium">
                  Zero missed habits logged today. Clean execution.
                </div>
              ) : (
                missedHabits.map((h) => {
                  const log = getHabitLog(data, h.id, today);
                  return (
                    <div
                      key={h.id}
                      className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">{h.title}</span>
                        <span className="text-[11px] text-[var(--danger)] font-medium">
                          {log?.missReason ?? 'Needs tag'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {MISS_REASONS.map((r: MissReason) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setHabitStatus(h.id, today, 'missed', { missReason: r })}
                            className={`py-2 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                              log?.missReason === r
                                ? 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
                                : 'border-[var(--border)] bg-[var(--card)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-semibold mb-1">Energy, Focus &amp; 1-Line Brutal Takeaway</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Keep it honest and brief. What actually drove or derailed output today?
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-medium flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-[var(--amber)]" />
                    Day Energy
                  </span>
                  <span className="font-mono-num font-bold text-[var(--amber)]">{energy}/10</span>
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setEnergy(n)}
                      className={`h-9 rounded-lg border text-xs font-mono-num font-semibold transition-colors ${
                        energy === n
                          ? 'border-[var(--amber)] bg-[var(--amber-soft)] text-[var(--amber)]'
                          : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-medium">Execution Focus</span>
                  <span className="font-mono-num font-bold text-[var(--sky)]">{focus}/10</span>
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setFocus(n)}
                      className={`h-9 rounded-lg border text-xs font-mono-num font-semibold transition-colors ${
                        focus === n
                          ? 'border-[var(--sky)] bg-[var(--sky-soft)] text-[var(--sky)]'
                          : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="shutdown-takeaway" className="block text-xs font-medium mb-1.5">
                  1-line brutal takeaway
                </label>
                <input
                  id="shutdown-takeaway"
                  type="text"
                  value={takeaway}
                  onChange={(e) => setTakeaway(e.target.value)}
                  placeholder="e.g., Opened messages before deep work and lost 90 minutes."
                  className="os-input w-full px-3.5 py-3 text-sm"
                  maxLength={180}
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold mb-1">
                  Lock Tomorrow&apos;s Top 3 MITs ({tomorrowMits.length}/3)
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Wake up knowing the exact 3 outcomes that make tomorrow a win.
                </p>
              </div>

              <div className="space-y-2">
                {tomorrowMits.map((mit, i) => (
                  <div
                    key={mit.id}
                    className="flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]"
                  >
                    <span className="font-mono-num text-xs font-bold text-[var(--text-muted)]">
                      0{i + 1}
                    </span>
                    <span className="text-xs font-medium flex-1">{mit.title}</span>
                    <button
                      type="button"
                      onClick={() => deleteMIT(mit.id)}
                      aria-label={`Remove ${mit.title}`}
                      className="text-[var(--text-muted)] hover:text-[var(--danger)] p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {tomorrowMits.length < 3 ? (
                <form onSubmit={handleAddTomorrowMit} className="flex gap-2">
                  <input
                    type="text"
                    value={newTomorrowMit}
                    onChange={(e) => setNewTomorrowMit(e.target.value)}
                    placeholder={`Add MIT #${tomorrowMits.length + 1} for tomorrow...`}
                    className="os-input flex-1 px-3 py-2.5 text-xs"
                  />
                  <button type="submit" className="os-btn-primary px-3.5 py-2.5 text-xs inline-flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" />
                    Lock
                  </button>
                </form>
              ) : (
                <div className="p-3 rounded-xl border border-[var(--emerald)]/30 bg-[var(--emerald-soft)] text-xs text-[var(--emerald)] font-medium">
                  3/3 non-negotiables locked for tomorrow.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer nav */}
        <div className="p-4 border-t border-[var(--border)] flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="os-btn-secondary px-4 py-2.5 text-xs"
            >
              Back
            </button>
          ) : (
            <button type="button" onClick={onClose} className="os-btn-secondary px-4 py-2.5 text-xs">
              Close
            </button>
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              className="os-btn-primary px-5 py-2.5 text-xs inline-flex items-center gap-1.5"
            >
              Next Step
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="px-5 py-2.5 rounded-xl bg-[var(--emerald)] text-black font-semibold text-xs hover:opacity-90 transition"
            >
              Complete Shutdown
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

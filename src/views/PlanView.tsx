import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  GOAL_COLORS,
  TIME_BLOCKS,
  type GoalColor,
  type TimeBlockSlot,
} from '../types/models';
import { useAppState } from '../hooks/useAppState';
import { computeGoalProgress } from '../utils/engine';
import { getTomorrowForecast } from '../utils/coach';
import { addDays } from '../utils/dates';
import { cn } from '../utils/cn';
import { FutureLetters } from '../components/FutureLetters';

const COLOR_HEX: Record<GoalColor, string> = {
  emerald: '#34d399',
  sky: '#5cc8ff',
  amber: '#f5b942',
  rose: '#fb7185',
  slate: '#94a3b8',
};

export function PlanView() {
  const {
    data,
    today,
    addGoal,
    updateGoal,
    deleteGoal,
    addMIT,
    updateMIT,
    updateHabit,
    addInboxItem,
    deleteInboxItem,
    promoteInboxToMIT,
  } = useAppState();

  const tomorrow = addDays(today, 1);

  const [showGoalForm, setShowGoalForm] = useState(false);
  const [title, setTitle] = useState('');
  const [why, setWhy] = useState('');
  const [metricLabel, setMetricLabel] = useState('');
  const [preMortemObstacle, setPreMortemObstacle] = useState('');
  const [preMortemPlan, setPreMortemPlan] = useState('');
  const [color, setColor] = useState<GoalColor>('emerald');

  const [editingPremortemId, setEditingPremortemId] = useState<string | null>(null);
  const [pmObstacleDraft, setPmObstacleDraft] = useState('');
  const [pmPlanDraft, setPmPlanDraft] = useState('');

  const [tomorrowMitDraft, setTomorrowMitDraft] = useState('');
  const [inboxDraft, setInboxDraft] = useState('');
  const [inboxGoalId, setInboxGoalId] = useState('');

  const tomorrowForecast = useMemo(
    () => getTomorrowForecast(data, today),
    [data, today]
  );

  const activeGoals = useMemo(
    () => data.goals.filter((g) => g.status === 'active'),
    [data.goals]
  );
  const completedGoals = useMemo(
    () => data.goals.filter((g) => g.status !== 'active'),
    [data.goals]
  );

  const todayMits = useMemo(
    () => data.mits.filter((m) => m.date === today),
    [data.mits, today]
  );
  const activeHabits = useMemo(
    () => data.habits.filter((h) => !h.archived && h.mode === 'build'),
    [data.habits]
  );

  const handleGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (
      addGoal({
        title: title.trim(),
        why: why.trim() || 'Focused 90-day commitment.',
        metricLabel: metricLabel.trim() || '90-day execution rate',
        preMortemObstacle: preMortemObstacle.trim() || undefined,
        preMortemPlan: preMortemPlan.trim() || undefined,
        targetDays: 90,
        startDate: today,
        color,
      })
    ) {
      setTitle('');
      setWhy('');
      setMetricLabel('');
      setPreMortemObstacle('');
      setPreMortemPlan('');
      setShowGoalForm(false);
    }
  };

  const handleTomorrowMitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tomorrowMitDraft.trim()) return;
    if (addMIT(tomorrowMitDraft.trim(), { date: tomorrow })) {
      setTomorrowMitDraft('');
    }
  };

  const handleInboxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inboxDraft.trim()) return;
    addInboxItem(inboxDraft, inboxGoalId || null);
    setInboxDraft('');
  };

  const unscheduledMits = todayMits.filter((m) => !m.timeBlock);
  const unscheduledHabits = activeHabits.filter((h) => !h.timeBlock);

  return (
    <div className="space-y-10 animate-fade-up">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-[var(--text-muted)]">90-day goals, blocks, inbox &amp; capsules</p>
          <h1 className="text-[30px] sm:text-[36px] font-semibold tracking-[-0.04em] leading-[1.08] mt-1">
            Plan
          </h1>
        </div>

        <button
          type="button"
          disabled={activeGoals.length >= 3}
          onClick={() => setShowGoalForm((s) => !s)}
          className="os-btn-primary px-4 py-2 text-[12.5px] inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          New Goal ({activeGoals.length}/3)
        </button>
      </header>

      {/* Tomorrow Forecast Strip */}
      <section className="os-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em]',
                tomorrowForecast.isWeakestDay ? 'text-[var(--amber)]' : 'text-[var(--accent)]'
              )}
            >
              {tomorrowForecast.isWeakestDay ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {tomorrowForecast.isWeakestDay ? 'High-risk tomorrow' : 'Tomorrow'}
            </span>
            <span className="text-[13px] font-medium">{tomorrowForecast.label}</span>
            {tomorrowForecast.weekdayRate !== null && (
              <span className="text-[12px] font-mono-num text-[var(--text-muted)]">
                · avg {tomorrowForecast.weekdayRate}%
              </span>
            )}
          </div>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            {tomorrowForecast.scheduledCount} habits scheduled · {tomorrowForecast.mitsLocked}/3 priorities locked
            {tomorrowForecast.isWeakestDay
              ? ' — Historically your lowest weekday. Keep 2m Floors ready.'
              : '.'}
          </p>
        </div>

        {tomorrowForecast.mitsLocked < 3 ? (
          <form onSubmit={handleTomorrowMitSubmit} className="flex items-center gap-2 w-full lg:w-auto lg:min-w-[330px]">
            <input
              type="text"
              value={tomorrowMitDraft}
              onChange={(e) => setTomorrowMitDraft(e.target.value)}
              placeholder={`Lock tomorrow MIT #${tomorrowForecast.mitsLocked + 1}…`}
              className="os-input flex-1 px-4 py-2 text-[12.5px] rounded-full"
            />
            <button type="submit" disabled={!tomorrowMitDraft.trim()} className="os-btn-primary px-4 py-2 text-[12px] shrink-0">
              Lock
            </button>
          </form>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--accent)] shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            3/3 locked
          </span>
        )}
      </section>

      {/* North Star Goals */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-2 px-1">
          <h2 className="text-[18px] font-medium tracking-[-0.025em]">North Star Goals</h2>
          <span className="text-[12px] text-[var(--text-muted)]">Max 3 active · auto-tracked</span>
        </div>

        {showGoalForm && activeGoals.length < 3 && (
          <form onSubmit={handleGoalSubmit} className="os-card p-6 space-y-3.5">
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Goal title"
                className="os-input px-4 py-2.5 text-[13px]"
              />
              <input
                type="text"
                value={metricLabel}
                onChange={(e) => setMetricLabel(e.target.value)}
                placeholder="Target outcome (e.g., 100 deep hours)"
                className="os-input px-4 py-2.5 text-[13px]"
              />
            </div>
            <input
              type="text"
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="Why this 90-day goal matters…"
              className="os-input w-full px-4 py-2.5 text-[12.5px]"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={preMortemObstacle}
                onChange={(e) => setPreMortemObstacle(e.target.value)}
                placeholder="Pre-Mortem IF obstacle…"
                className="os-input px-4 py-2.5 text-[12.5px]"
              />
              <input
                type="text"
                value={preMortemPlan}
                onChange={(e) => setPreMortemPlan(e.target.value)}
                placeholder="THEN rescue plan…"
                className="os-input px-4 py-2.5 text-[12.5px]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                {GOAL_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColor(c.id)}
                    aria-label={c.label}
                    className={cn(
                      'w-5 h-5 rounded-full transition-transform',
                      color === c.id ? 'scale-125 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--bg)]' : 'opacity-60 hover:opacity-100'
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowGoalForm(false)} className="os-btn-secondary px-4 py-2 text-[12px]">
                  Cancel
                </button>
                <button type="submit" className="os-btn-primary px-5 py-2 text-[12px]">
                  Lock goal
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="grid md:grid-cols-3 gap-5">
          {activeGoals.map((goal) => {
            const p = computeGoalProgress(data, goal, today);
            const hex = COLOR_HEX[goal.color] ?? '#34d399';
            const isEditingPm = editingPremortemId === goal.id;
            return (
              <article key={goal.id} className="group os-card os-card-hover p-6 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[11px] font-mono-num text-[var(--text-muted)]">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: hex, boxShadow: `0 0 8px ${hex}` }} />
                      {p.daysRemaining}d left
                    </span>
                    <div className="flex items-center gap-0.5 opacity-75 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => updateGoal(goal.id, { status: 'completed' })}
                        aria-label={`Complete ${goal.title}`}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateGoal(goal.id, { status: 'archived' })}
                        aria-label={`Archive ${goal.title}`}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)]"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteGoal(goal.id)}
                        aria-label={`Delete ${goal.title}`}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-[17px] font-medium leading-snug tracking-[-0.02em]">{goal.title}</h3>
                    <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed mt-1">{goal.why}</p>
                  </div>

                  {/* Pre-Mortem recessed well */}
                  <div className="bento-well p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        Pre-Mortem
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditingPm) {
                            setEditingPremortemId(null);
                          } else {
                            setEditingPremortemId(goal.id);
                            setPmObstacleDraft(goal.preMortemObstacle ?? '');
                            setPmPlanDraft(goal.preMortemPlan ?? '');
                          }
                        }}
                        aria-label={`Edit pre-mortem for ${goal.title}`}
                        className="text-[10.5px] text-[var(--text-muted)] hover:text-[var(--text)] inline-flex items-center gap-1"
                      >
                        <Pencil className="w-2.5 h-2.5" />
                        {isEditingPm ? 'Cancel' : 'Edit'}
                      </button>
                    </div>

                    {isEditingPm ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          updateGoal(goal.id, {
                            preMortemObstacle: pmObstacleDraft.trim() || undefined,
                            preMortemPlan: pmPlanDraft.trim() || undefined,
                          });
                          setEditingPremortemId(null);
                        }}
                        className="space-y-1.5 pt-1"
                      >
                        <input
                          type="text"
                          value={pmObstacleDraft}
                          onChange={(e) => setPmObstacleDraft(e.target.value)}
                          placeholder="IF obstacle hits…"
                          className="os-input w-full px-3 py-1.5 text-[11.5px]"
                        />
                        <input
                          type="text"
                          value={pmPlanDraft}
                          onChange={(e) => setPmPlanDraft(e.target.value)}
                          placeholder="THEN rescue action…"
                          className="os-input w-full px-3 py-1.5 text-[11.5px]"
                        />
                        <button type="submit" className="os-btn-primary w-full py-1.5 text-[11px]">
                          Save protocol
                        </button>
                      </form>
                    ) : goal.preMortemObstacle || goal.preMortemPlan ? (
                      <div className="text-[11.5px] leading-snug space-y-1">
                        {goal.preMortemObstacle && (
                          <div className="text-[var(--text-muted)]">
                            <span className="text-[var(--amber)] font-medium mr-1">If</span>
                            {goal.preMortemObstacle}
                          </div>
                        )}
                        {goal.preMortemPlan && (
                          <div className="text-[var(--text-secondary)]">
                            <span className="text-[var(--accent)] font-medium mr-1">Then</span>
                            {goal.preMortemPlan}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--text-muted)]">No rescue plan set.</p>
                    )}
                  </div>
                </div>

                {/* Progress */}
                <div className="space-y-3 pt-4 border-t border-[var(--hairline)]">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11.5px] text-[var(--text-muted)]">Execution</span>
                    <span className="display-num text-[32px]" style={{ color: hex }}>
                      {p.executionRate}
                      <span className="text-[13px] text-[var(--text-muted)] ml-0.5">%</span>
                    </span>
                  </div>
                  <div className="h-[4px] rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${p.executionRate}%`, backgroundColor: hex }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-muted)]">
                    <span>Day {p.daysElapsed}/{goal.targetDays}</span>
                    <span>MITs {p.linkedMitsDone}/{p.linkedMitsCount}</span>
                  </div>
                </div>
              </article>
            );
          })}

          {Array.from({ length: Math.max(0, 3 - activeGoals.length) }).map((_, i) => (
            <button
              key={`empty-${i}`}
              type="button"
              onClick={() => setShowGoalForm(true)}
              className="min-h-[220px] rounded-[24px] bg-[var(--surface-subtle)] hover:bg-[var(--card-hover)] p-6 flex flex-col items-center justify-center gap-2 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
            >
              <Plus className="w-5 h-5" />
              <span className="text-[13px] font-medium">Slot #{activeGoals.length + i + 1}</span>
              <span className="text-[11.5px] opacity-70">90-day goal</span>
            </button>
          ))}
        </div>

        {completedGoals.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {completedGoals.map((g) => (
              <div key={g.id} className="px-3.5 py-1.5 rounded-full bg-[var(--surface-subtle)] text-[12px] flex items-center gap-2">
                <span className="text-[var(--text-secondary)]">{g.title}</span>
                <span className="text-[10.5px] text-[var(--text-muted)] capitalize">{g.status}</span>
                {activeGoals.length < 3 && (
                  <button type="button" onClick={() => updateGoal(g.id, { status: 'active' })} className="text-[11px] font-medium text-[var(--accent)] hover:underline">
                    Reactivate
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Time-Blocks & Inbox */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 min-w-0 os-card p-6 space-y-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[16px] font-medium tracking-[-0.02em]">Time Blocks</h2>
            <span className="text-[12px] text-[var(--text-muted)]">Today’s schedule</span>
          </div>

          <div className="space-y-4">
            {TIME_BLOCKS.map((tb) => {
              const blockMits = todayMits.filter((m) => m.timeBlock === tb.id);
              const blockHabits = activeHabits.filter((h) => h.timeBlock === tb.id);

              return (
                <div key={tb.id} className="bento-well p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tb.color }} />
                      <span className="text-[13px] font-medium">{tb.label}</span>
                      <span className="text-[11px] font-mono-num text-[var(--text-muted)]">{tb.window}</span>
                    </div>
                    <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                      {blockMits.length + blockHabits.length}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {blockMits.map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--card-solid)]/60">
                        <span className={cn('text-[12.5px] truncate', m.completed && 'line-through text-[var(--text-muted)]')}>
                          <span className="text-[var(--sky)] text-[10.5px] font-medium mr-2">MIT</span>
                          {m.title}
                        </span>
                        <select
                          aria-label={`Change time block for ${m.title}`}
                          value={m.timeBlock ?? ''}
                          onChange={(e) => updateMIT(m.id, { timeBlock: (e.target.value as TimeBlockSlot) || null })}
                          className="os-input px-2.5 py-1 text-[11px] rounded-full shrink-0"
                        >
                          <option value="">Unassign</option>
                          {TIME_BLOCKS.map((opt) => (
                            <option key={opt.id} value={opt.id}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                    {blockHabits.map((h) => (
                      <div key={h.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--card-solid)]/40">
                        <span className="text-[12.5px] truncate">{h.title}</span>
                        <select
                          aria-label={`Change time block for ${h.title}`}
                          value={h.timeBlock ?? ''}
                          onChange={(e) => updateHabit(h.id, { timeBlock: (e.target.value as TimeBlockSlot) || null })}
                          className="os-input px-2.5 py-1 text-[11px] rounded-full shrink-0"
                        >
                          <option value="">Unassign</option>
                          {TIME_BLOCKS.map((opt) => (
                            <option key={opt.id} value={opt.id}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                    {blockMits.length === 0 && blockHabits.length === 0 && (
                      <p className="text-[11.5px] text-[var(--text-muted)] px-1">Open slot.</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {(unscheduledMits.length > 0 || unscheduledHabits.length > 0) && (
            <div className="pt-4 border-t border-[var(--hairline)] space-y-2">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Unscheduled</div>
              <div className="space-y-1.5">
                {unscheduledMits.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 py-1.5 px-1">
                    <span className="text-[12.5px] truncate text-[var(--text-secondary)]">MIT · {m.title}</span>
                    <select
                      aria-label={`Assign time block for ${m.title}`}
                      value=""
                      onChange={(e) => updateMIT(m.id, { timeBlock: (e.target.value as TimeBlockSlot) || null })}
                      className="os-input px-2.5 py-1 text-[11px] rounded-full"
                    >
                      <option value="">Assign…</option>
                      {TIME_BLOCKS.map((opt) => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                ))}
                {unscheduledHabits.map((h) => (
                  <div key={h.id} className="flex items-center justify-between gap-2 py-1.5 px-1">
                    <span className="text-[12.5px] truncate text-[var(--text-secondary)]">{h.title}</span>
                    <select
                      aria-label={`Assign time block for ${h.title}`}
                      value=""
                      onChange={(e) => updateHabit(h.id, { timeBlock: (e.target.value as TimeBlockSlot) || null })}
                      className="os-input px-2.5 py-1 text-[11px] rounded-full"
                    >
                      <option value="">Assign…</option>
                      {TIME_BLOCKS.map((opt) => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Brain Dump Inbox */}
        <section className="lg:col-span-5 min-w-0 os-card p-6 space-y-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[16px] font-medium tracking-[-0.02em]">Inbox</h2>
            <span className="font-mono-num text-[12px] text-[var(--text-muted)]">{data.inbox.length}</span>
          </div>

          <form onSubmit={handleInboxSubmit} className="space-y-2.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={inboxDraft}
                onChange={(e) => setInboxDraft(e.target.value)}
                placeholder="Dump task or idea…"
                className="os-input flex-1 px-4 py-2.5 text-[12.5px] rounded-full"
              />
              <button type="submit" disabled={!inboxDraft.trim()} className="os-btn-primary px-4 py-2.5 text-[12px]">
                Add
              </button>
            </div>
            {activeGoals.length > 0 && (
              <select
                aria-label="Link captured item to goal"
                value={inboxGoalId}
                onChange={(e) => setInboxGoalId(e.target.value)}
                className="os-input w-full px-4 py-2 text-[12px] rounded-full"
              >
                <option value="">Link to goal (optional)</option>
                {activeGoals.map((g) => (
                  <option key={g.id} value={g.id}>{g.title}</option>
                ))}
              </select>
            )}
          </form>

          {data.inbox.length === 0 ? (
            <p className="text-[12.5px] text-[var(--text-muted)] py-8 text-center">Inbox zero.</p>
          ) : (
            <div className="os-list border-t border-[var(--hairline)]">
              {data.inbox.map((item) => (
                <div key={item.id} className="py-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[13px] font-medium leading-snug">{item.text}</span>
                    <button
                      type="button"
                      onClick={() => deleteInboxItem(item.id)}
                      aria-label={`Delete ${item.text}`}
                      className="text-[var(--text-muted)] hover:text-[var(--danger)] p-1 rounded-full shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {item.tag && <div className="text-[11px] text-[var(--amber)]">{item.tag}</div>}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => promoteInboxToMIT(item.id, today)}
                      className="os-btn-secondary px-3 py-1 text-[11px] inline-flex items-center gap-1"
                    >
                      <ArrowRight className="w-3 h-3 text-[var(--accent)]" /> Today
                    </button>
                    <button
                      type="button"
                      onClick={() => promoteInboxToMIT(item.id, tomorrow)}
                      className="os-btn-secondary px-3 py-1 text-[11px] inline-flex items-center gap-1"
                    >
                      <ArrowRight className="w-3 h-3 text-[var(--sky)]" /> Tomorrow
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <FutureLetters />
    </div>
  );
}

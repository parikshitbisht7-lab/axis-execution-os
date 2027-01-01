import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BatteryLow,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Gauge,
  MessageSquare,
  Minus,
  Moon,
  Play,
  Plus,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import {
  TIME_BLOCKS,
  getCurrentTimeBlock,
  getHabitColorHex,
  type EnergyMode,
  type Habit,
  type MissReason,
  type TimeBlockSlot,
} from '../types/models';
import { useAppState } from '../hooks/useAppState';
import type { TimerController } from '../components/FocusTimer';
import { ExecutionRing } from '../components/ExecutionRing';
import { MissReasonPopover } from '../components/MissReasonPopover';
import { RelapsePopover } from '../components/RelapsePopover';
import {
  computeDailyScore,
  computeHabitStats,
  getDelayedDays,
  getHabitLog,
  getViceCleanMs,
  getWeeklyTargetProgress,
  isHabitScheduledOn,
  isHabitWin,
} from '../utils/engine';
import { computeNextBestAction } from '../utils/coach';
import {
  DAY_NAMES_SHORT,
  addDays,
  formatCleanDuration,
  formatReadableDate,
  getLastNDates,
  parseLocalDate,
} from '../utils/dates';
import { playCheckPop } from '../utils/audio';
import { cn } from '../utils/cn';

interface TodayViewProps {
  timer: TimerController & {
    launchForHabit: (habitId: string, minutes: number) => void;
    launchForMIT: (mitId: string) => void;
  };
  onOpenHabitModal: (mode: 'build' | 'vice', existing?: Habit) => void;
  onOpenShutdown: () => void;
  onStartRoutine: (slot: TimeBlockSlot) => void;
  onOpenSOS: (viceId: string) => void;
}

function smartStep(target: number): number {
  if (target >= 100) return 10;
  if (target >= 20) return 5;
  return 1;
}

export function TodayView({
  timer,
  onOpenHabitModal,
  onOpenShutdown,
  onStartRoutine,
  onOpenSOS,
}: TodayViewProps) {
  const {
    data,
    today,
    setHabitStatus,
    setHabitLogNote,
    clearHabitLog,
    stepHabitValue,
    setHabitValue,
    logRelapse,
    applyStreakFreeze,
    lockMorningPledge,
    setEnergyMode,
    addMIT,
    toggleMIT,
    deleteMIT,
    addInboxItem,
    updateSettings,
    loadDemo,
    setActiveTab,
  } = useAppState();

  const [selectedDate, setSelectedDate] = useState(today);
  const isPastDay = selectedDate < today;
  const activeDate = selectedDate > today ? today : selectedDate;

  const [newMit, setNewMit] = useState('');
  const [dumpText, setDumpText] = useState('');
  const [pledgeDraft, setPledgeDraft] = useState('');
  const [missTarget, setMissTarget] = useState<Habit | null>(null);
  const [relapseTarget, setRelapseTarget] = useState<Habit | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [editingQtyId, setEditingQtyId] = useState<string | null>(null);
  const [editingQtyVal, setEditingQtyVal] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const score = useMemo(() => computeDailyScore(data, activeDate), [data, activeDate]);
  const currency = data.settings.currencySymbol || '₹';
  const pledgedToday = data.morningPledges[activeDate];
  const energyMode: EnergyMode = data.energyModes[activeDate] ?? 'steady';
  const liveBlock = getCurrentTimeBlock(new Date(nowMs));

  const nextAction = useMemo(
    () => (isPastDay ? null : computeNextBestAction(data, today)),
    [data, today, isPastDay]
  );

  const sparkline = useMemo(() => {
    const last7 = getLastNDates(7, activeDate);
    return last7.map((d) => {
      const b = computeDailyScore(data, d);
      return {
        date: d,
        label: DAY_NAMES_SHORT[parseLocalDate(d).getDay()].slice(0, 1),
        score: b.possible > 0 ? b.score : 0,
        isCurrent: d === activeDate,
      };
    });
  }, [data, activeDate]);

  const dayMits = useMemo(
    () =>
      data.mits
        .filter((m) => m.date === activeDate)
        .sort((a, b) => Number(a.completed) - Number(b.completed) || a.sortOrder - b.sortOrder),
    [data.mits, activeDate]
  );

  const goalMap = useMemo(() => new Map(data.goals.map((g) => [g.id, g])), [data.goals]);

  const { scheduledHabits, vices } = useMemo(() => {
    const active = data.habits.filter((h) => !h.archived && !h.paused);
    const build = active
      .filter((h) => h.mode === 'build' && isHabitScheduledOn(h, activeDate, data))
      .map((habit) => ({
        habit,
        log: getHabitLog(data, habit.id, activeDate),
        stats: computeHabitStats(data, habit, activeDate),
      }))
      .sort((a, b) => {
        if (a.stats.neverMissTwice !== b.stats.neverMissTwice) {
          return a.stats.neverMissTwice ? -1 : 1;
        }
        const aDone = a.log && (isHabitWin(a.log.status) || a.log.status === 'freeze') ? 1 : 0;
        const bDone = b.log && (isHabitWin(b.log.status) || b.log.status === 'freeze') ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        return a.habit.sortOrder - b.habit.sortOrder;
      });

    const v = active
      .filter((h) => h.mode === 'vice')
      .map((habit) => ({
        habit,
        clean: getViceCleanMs(data, habit, nowMs),
        stats: computeHabitStats(data, habit, activeDate),
        dayLog: getHabitLog(data, habit.id, activeDate),
      }));

    return { scheduledHabits: build, vices: v };
  }, [data, activeDate, nowMs]);

  const isEmpty =
    data.habits.length === 0 && data.mits.length === 0 && data.goals.length === 0;
  const nmtCount = scheduledHabits.filter((s) => s.stats.neverMissTwice).length;
  const shutdownDone = Boolean(data.shutdowns[activeDate]);

  const handleMitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMit.trim()) return;
    if (addMIT(newMit, { date: activeDate })) setNewMit('');
  };

  const handleDumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dumpText.trim()) return;
    addInboxItem(dumpText);
    setDumpText('');
  };

  const handleExecuteNextAction = () => {
    if (!nextAction) return;
    if (nextAction.habit) {
      if (nextAction.habit.type === 'timed') {
        timer.launchForHabit(nextAction.habit.id, nextAction.habit.target);
      } else {
        if (data.settings.soundEnabled) playCheckPop();
        setHabitStatus(
          nextAction.habit.id,
          today,
          energyMode === 'low' ? 'floor' : 'full'
        );
      }
    } else if (nextAction.mit) {
      timer.launchForMIT(nextAction.mit.id);
    } else {
      onOpenShutdown();
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Calm Editorial Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--text-muted)]">
              <button
                type="button"
                onClick={() => setSelectedDate(addDays(activeDate, -1))}
                aria-label="Previous day"
                title="Backfill previous day"
                className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--card-hover)] hover:text-[var(--text)] transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="tabular-nums tracking-[-0.01em] px-0.5">
                {formatReadableDate(activeDate)}
              </span>
              <button
                type="button"
                disabled={!isPastDay}
                onClick={() => setSelectedDate(addDays(activeDate, 1))}
                aria-label="Next day"
                className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--card-hover)] hover:text-[var(--text)] disabled:opacity-25 transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {isPastDay && (
              <button
                type="button"
                onClick={() => setSelectedDate(today)}
                className="px-2.5 py-0.5 rounded-full bg-[var(--amber-soft)] text-[10.5px] font-medium text-[var(--amber)] hover:opacity-85 transition"
              >
                Back to today
              </button>
            )}
          </div>
          <h1 className="text-[30px] sm:text-[36px] font-semibold tracking-[-0.04em] leading-[1.08]">
            {isPastDay ? 'Past Day Audit' : 'Today'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="seg-track" role="group" aria-label="Energy mode">
            {([
              { id: 'peak', label: 'Peak', icon: Zap, col: 'var(--accent)' },
              { id: 'steady', label: 'Steady', icon: Gauge, col: 'var(--sky)' },
              { id: 'low', label: 'Low', icon: BatteryLow, col: 'var(--amber)' },
            ] as const).map(({ id, label, icon: Icon, col }) => {
              const active = energyMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEnergyMode(activeDate, id)}
                  className={cn(
                    'seg-pill px-3 py-1.5 inline-flex items-center gap-1.5',
                    active && 'seg-pill-active'
                  )}
                >
                  <Icon className="w-3 h-3" style={{ color: active ? col : undefined }} />
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => timer.setIsOpen(true)}
            aria-label="Open focus timer"
            title="Focus Timer (Space)"
            className="os-btn-secondary w-9 h-9 inline-flex items-center justify-center shrink-0"
          >
            <Clock className="w-4 h-4 text-[var(--text-secondary)]" />
          </button>

          <button
            type="button"
            onClick={onOpenShutdown}
            className={cn(
              'px-4 h-9 text-[12.5px] inline-flex items-center gap-1.5 shrink-0',
              shutdownDone
                ? 'rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                : 'os-btn-primary'
            )}
          >
            <Moon className="w-3.5 h-3.5" />
            {shutdownDone ? 'Closed' : 'Shutdown'}
          </button>
        </div>
      </header>

      {/* Low Battery Subtle Notice */}
      {!isEmpty && energyMode === 'low' && (
        <div className="px-4 py-2.5 rounded-full bg-[var(--amber-soft)] flex items-center justify-between gap-3 text-[12px]">
          <span className="flex items-center gap-2 text-[var(--amber)] min-w-0">
            <BatteryLow className="w-4 h-4 shrink-0" />
            <span className="truncate">
              <strong>Low battery mode</strong> — 2m Floors keep your streaks alive today.
            </span>
          </span>
          <button
            type="button"
            onClick={() => setEnergyMode(activeDate, 'steady')}
            className="text-[11px] font-medium text-[var(--text)] opacity-80 hover:opacity-100 shrink-0"
          >
            Reset
          </button>
        </div>
      )}

      {/* First-Run Onboarding Card */}
      {isEmpty && !data.settings.dismissedEmptyBanner && (
        <div className="os-card p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[16px] font-medium tracking-[-0.02em]">Ready for a clean start</h2>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1 leading-relaxed max-w-lg">
                Everything runs privately offline on your device. Add your first habit or load 62 days of realistic history to explore every chart and insight immediately.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
            <button type="button" onClick={loadDemo} className="os-btn-primary px-5 py-2.5 text-[12.5px] flex-1 sm:flex-none">
              Load 62-Day Demo
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ dismissedEmptyBanner: true })}
              aria-label="Dismiss welcome banner"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--card-hover)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* MONUMENTAL OURA / WHOOP 2026 HERO BENTO */}
      <section className="os-card rounded-[28px] overflow-hidden">
        <div className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center gap-7 md:gap-10">
          <div className="flex items-center gap-6 shrink-0">
            <ExecutionRing
              score={score.score}
              size={152}
              strokeWidth={8}
              label={isPastDay ? 'Past day' : 'Readiness'}
            />
            <div className="md:hidden space-y-2">
              <div className="text-[15px] font-medium tracking-[-0.02em]">
                {isPastDay ? 'Archived score' : 'Daily execution'}
              </div>
              {nmtCount > 0 ? (
                <span className="nmt-badge px-2.5 py-0.5 rounded-full text-[10.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap">
                  <AlertTriangle className="w-3 h-3" />
                  {nmtCount} Never miss twice
                </span>
              ) : (
                <div className="text-[12px] text-[var(--text-muted)]">Zero double misses</div>
              )}
              {pledgedToday && (
                <div className="text-[11.5px] text-[var(--accent)] truncate max-w-[160px]">
                  “{pledgedToday.intention}”
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-6">
            <div className="hidden md:flex items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                {nmtCount > 0 && (
                  <span className="nmt-badge px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap">
                    <AlertTriangle className="w-3 h-3" />
                    {nmtCount} never miss twice
                  </span>
                )}
                {pledgedToday && (
                  <span className="text-[12.5px] text-[var(--text-secondary)] truncate">
                    <span className="text-[var(--accent)] mr-1.5">●</span>
                    {pledgedToday.intention}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('analytics')}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors shrink-0"
              >
                Analytics <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 sm:gap-8">
              <div>
                <div className="text-[11.5px] text-[var(--text-muted)]">Habits</div>
                <div className="display-num text-[34px] sm:text-[42px] mt-2">
                  {score.habitsFull + score.habitsFloor}
                  <span className="text-[16px] sm:text-[18px] text-[var(--text-muted)] font-normal ml-1">/{score.habitsDue}</span>
                </div>
                <div className="text-[11.5px] mt-2 text-[var(--text-muted)] truncate">
                  {score.habitsFloor > 0 ? (
                    <span className="text-[var(--amber)]">{score.habitsFloor} floor win</span>
                  ) : (
                    'Scheduled'
                  )}
                </div>
              </div>

              <div>
                <div className="text-[11.5px] text-[var(--text-muted)]">Top MITs</div>
                <div className="display-num text-[34px] sm:text-[42px] mt-2">
                  {score.mitsDone}
                  <span className="text-[16px] sm:text-[18px] text-[var(--text-muted)] font-normal ml-1">/{score.mitsTotal}</span>
                </div>
                <div className="text-[11.5px] mt-2 text-[var(--text-muted)] truncate">Max 3 daily</div>
              </div>

              <div>
                <div className="text-[11.5px] text-[var(--text-muted)]">Vices</div>
                <div className="display-num text-[34px] sm:text-[42px] mt-2">
                  {score.vicesClean}
                  <span className="text-[16px] sm:text-[18px] text-[var(--text-muted)] font-normal ml-1">/{score.vicesActive}</span>
                </div>
                <div className="text-[11.5px] mt-2 truncate">
                  {score.vicesRelapsed > 0 ? (
                    <span className="text-[var(--danger)]">{score.vicesRelapsed} relapse</span>
                  ) : (
                    <span className="text-[var(--accent)]">Holding line</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Minimal 7-Day Pulse Bars */}
          <div className="md:w-[158px] shrink-0 pt-5 md:pt-0 border-t md:border-t-0 md:border-l border-[var(--hairline)] md:pl-8">
            <div className="flex items-baseline justify-between mb-3">
              <span className="text-[11px] text-[var(--text-muted)]">7-day pulse</span>
              <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                {Math.round(sparkline.reduce((a, b) => a + b.score, 0) / 7)}%
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-[56px]">
              {sparkline.map((pt) => (
                <div key={pt.date} className="flex flex-col items-center gap-1.5 h-full justify-end" title={`${pt.date}: ${pt.score}%`}>
                  <div className="w-[8px] flex-1 flex items-end rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                    <div
                      className="w-full rounded-full transition-all duration-500"
                      style={{
                        height: `${pt.score > 0 ? Math.max(12, pt.score) : 8}%`,
                        backgroundColor: pt.isCurrent
                          ? pt.score >= 80
                            ? 'var(--accent)'
                            : pt.score >= 50
                            ? 'var(--amber)'
                            : 'var(--danger)'
                          : pt.score >= 75
                          ? 'var(--accent)'
                          : pt.score >= 45
                          ? 'var(--amber)'
                          : 'var(--border-strong)',
                        opacity: pt.isCurrent ? 1 : 0.62,
                      }}
                    />
                  </div>
                  <span className={cn('text-[9.5px]', pt.isCurrent ? 'text-[var(--text)] font-medium' : 'text-[var(--text-muted)]')}>
                    {pt.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Integrated Single-Line Next Best Action Footer inside Hero */}
        {!isEmpty && !isPastDay && nextAction && (
          <div className="px-6 sm:px-8 py-4 border-t border-[var(--hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--surface-subtle)]/40">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    nextAction.kind === 'nmt' || nextAction.kind === 'delayed_mit' ? 'var(--danger)' : 'var(--accent)',
                  boxShadow:
                    nextAction.kind === 'nmt' || nextAction.kind === 'delayed_mit'
                      ? '0 0 10px var(--danger)'
                      : '0 0 10px var(--accent)',
                }}
              />
              <div className="min-w-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)] shrink-0">
                  Next
                </span>
                <span className="text-[13.5px] font-medium truncate">{nextAction.label}</span>
                <span className="text-[12px] text-[var(--text-muted)] truncate hidden sm:inline">
                  {nextAction.reason}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExecuteNextAction}
              className="os-btn-secondary px-4 py-1.5 text-[12px] inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              {nextAction.habit?.type === 'timed' || nextAction.mit ? (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  Start focus
                </>
              ) : nextAction.kind === 'done' ? (
                'Close day'
              ) : energyMode === 'low' ? (
                'Hit 2m floor'
              ) : (
                'Mark done'
              )}
            </button>
          </div>
        )}
      </section>

      {/* Quiet Inline Daily Pledge (when unset) */}
      {!isEmpty && !isPastDay && !pledgedToday && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lockMorningPledge(pledgeDraft);
            setPledgeDraft('');
          }}
          className="px-2 flex flex-col sm:flex-row sm:items-center gap-2.5"
        >
          <span className="text-[12px] text-[var(--text-muted)] shrink-0">Today’s pledge</span>
          <input
            type="text"
            value={pledgeDraft}
            onChange={(e) => setPledgeDraft(e.target.value)}
            placeholder="One standard you refuse to break today…"
            className="os-input flex-1 px-4 py-2 text-[12.5px] rounded-full"
            maxLength={100}
          />
          <button type="submit" className="os-btn-secondary px-4 py-2 text-[12px] shrink-0">
            Commit
          </button>
        </form>
      )}

      {/* AIRY 2-COLUMN BENTO GRID */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 min-w-0 space-y-6">
          {/* Top 3 MITs */}
          <section className="os-card min-w-0 overflow-hidden">
            <div className="px-6 pt-6 pb-4 flex items-baseline justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-medium tracking-[-0.02em]">Top 3 Priorities</h2>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                  Unfinished tasks roll forward with a delay count.
                </p>
              </div>
              <span className="font-mono-num text-[12px] text-[var(--text-muted)] shrink-0">
                {dayMits.length} of 3
              </span>
            </div>

            {dayMits.length > 0 && (
              <div className="os-list border-t border-[var(--hairline)]">
                {dayMits.map((mit) => {
                  const delayed = getDelayedDays(mit, today);
                  const goal = mit.goalId ? goalMap.get(mit.goalId) : undefined;
                  const slot = TIME_BLOCKS.find((tb) => tb.id === mit.timeBlock);
                  const metaParts = [
                    slot?.label,
                    goal?.title,
                  ].filter(Boolean);

                  return (
                    <div
                      key={mit.id}
                      className={cn(
                        'group px-6 py-4 flex items-start gap-3.5 transition-colors hover:bg-[var(--card-hover)]',
                        mit.completed && 'opacity-45'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!mit.completed && data.settings.soundEnabled) playCheckPop();
                          toggleMIT(mit.id);
                        }}
                        aria-label={mit.completed ? `Uncheck ${mit.title}` : `Complete ${mit.title}`}
                        className={cn(
                          'mt-0.5 w-[22px] h-[22px] rounded-full border flex items-center justify-center shrink-0 transition-all active:scale-90',
                          mit.completed
                            ? 'bg-[var(--cta-bg)] border-[var(--cta-bg)] text-[var(--cta-ink)] animate-check-pop'
                            : 'border-[var(--border-strong)] hover:border-[var(--text)]'
                        )}
                      >
                        {mit.completed && <Check className="w-3 h-3" strokeWidth={3} />}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div
                          className={cn(
                            'text-[14px] font-medium leading-snug break-words tracking-[-0.01em]',
                            mit.completed && 'line-through text-[var(--text-muted)]'
                          )}
                        >
                          {mit.title}
                        </div>
                        {(delayed > 0 || metaParts.length > 0) && (
                          <div className="mt-1 text-[11.5px] text-[var(--text-muted)] truncate">
                            {delayed > 0 && (
                              <span className="text-[var(--danger)] font-medium font-mono-num">
                                Delayed {delayed}d
                              </span>
                            )}
                            {delayed > 0 && metaParts.length > 0 && <span className="mx-1.5">·</span>}
                            <span>{metaParts.join(' · ')}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0 opacity-85 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        {!mit.completed && (
                          <button
                            type="button"
                            onClick={() => timer.launchForMIT(mit.id)}
                            title="Focus timer"
                            aria-label={`Start timer for ${mit.title}`}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-colors"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteMIT(mit.id)}
                          title="Remove MIT"
                          aria-label={`Delete ${mit.title}`}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {dayMits.length < 3 && (
              <form
                onSubmit={handleMitSubmit}
                className="px-6 py-4 flex gap-2 border-t border-[var(--hairline)]"
              >
                <input
                  type="text"
                  value={newMit}
                  onChange={(e) => setNewMit(e.target.value)}
                  placeholder={`Add priority #${dayMits.length + 1}…`}
                  className="os-input flex-1 px-4 py-2 text-[12.5px] rounded-full"
                />
                <button
                  type="submit"
                  disabled={!newMit.trim()}
                  className="os-btn-primary px-4 py-2 text-[12px] inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </form>
            )}
          </section>

          {/* Today's Habits */}
          <section className="os-card min-w-0 overflow-hidden">
            <div className="px-6 pt-6 pb-4 flex items-baseline justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-medium tracking-[-0.02em]">
                  {isPastDay ? `Habits · ${formatReadableDate(activeDate)}` : 'Habits'}
                </h2>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                  Full win, 2-minute floor, or honest miss tag.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenHabitModal('build')}
                className="os-btn-secondary px-3.5 py-1.5 text-[12px] inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                New
              </button>
            </div>

            {scheduledHabits.length === 0 ? (
              <div className="px-6 py-12 text-center border-t border-[var(--hairline)]">
                <p className="text-[13px] text-[var(--text-muted)]">No habits scheduled for this day.</p>
                <button type="button" onClick={() => onOpenHabitModal('build')} className="mt-4 os-btn-secondary px-4 py-2 text-[12px]">
                  Create your first habit
                </button>
              </div>
            ) : (
              <div className="os-list border-t border-[var(--hairline)]">
                {scheduledHabits.map(({ habit, log, stats }) => {
                  const status = log?.status;
                  const hex = getHabitColorHex(habit.color);
                  const step = smartStep(habit.target);
                  const weeklyProg =
                    habit.scheduleType === 'weekly_target'
                      ? getWeeklyTargetProgress(data, habit, activeDate)
                      : null;
                  const qtyPct = Math.min(
                    100,
                    Math.round(((log?.value ?? 0) / Math.max(1, habit.target)) * 100)
                  );

                  return (
                    <div
                      key={habit.id}
                      className="px-6 py-5 space-y-3 transition-colors hover:bg-[var(--card-hover)]"
                    >
                      <div className="flex items-start gap-4">
                        {habit.type === 'binary' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (status === 'full') clearHabitLog(habit.id, activeDate);
                              else {
                                if (data.settings.soundEnabled) playCheckPop();
                                setHabitStatus(habit.id, activeDate, 'full');
                              }
                            }}
                            aria-label={status === 'full' ? `Unmark ${habit.title}` : `Complete ${habit.title}`}
                            className={cn(
                              'mt-0.5 w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition-all active:scale-90',
                              status === 'full' && 'text-[#050806] animate-check-pop border-transparent',
                              status === 'floor' && 'bg-[var(--amber)] border-transparent text-black'
                            )}
                            style={
                              status === 'full'
                                ? { backgroundColor: hex, boxShadow: `0 0 14px color-mix(in srgb, ${hex} 38%, transparent)` }
                                : !status
                                ? { borderColor: `color-mix(in srgb, ${hex} 50%, transparent)` }
                                : undefined
                            }
                          >
                            {status === 'full' && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                            {status === 'floor' && <span className="text-[11px] font-bold">½</span>}
                          </button>
                        )}

                        {habit.type === 'timed' && (
                          <button
                            type="button"
                            onClick={() => timer.launchForHabit(habit.id, habit.target)}
                            title="Start timer & auto-log"
                            aria-label={`Start ${habit.target} minute timer for ${habit.title}`}
                            className="mt-0.5 w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all active:scale-90"
                            style={
                              status === 'full'
                                ? { backgroundColor: hex, color: '#050806' }
                                : { backgroundColor: `color-mix(in srgb, ${hex} 14%, transparent)`, color: hex }
                            }
                          >
                            {status === 'full' ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : <Play className="w-3 h-3 fill-current ml-0.5" />}
                          </button>
                        )}

                        {habit.type === 'quantitative' && (
                          <div className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] p-0.5 shrink-0 mt-0.5">
                            <button
                              type="button"
                              onClick={() => stepHabitValue(habit.id, activeDate, -step)}
                              aria-label={`Decrease ${habit.title} by ${step}`}
                              className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (data.settings.soundEnabled) playCheckPop();
                                stepHabitValue(habit.id, activeDate, step);
                              }}
                              aria-label={`Increase ${habit.title} by ${step}`}
                              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[var(--card-hover)] transition"
                              style={{ color: hex }}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <button
                              type="button"
                              onClick={() => onOpenHabitModal('build', habit)}
                              className="text-[14.5px] font-medium tracking-[-0.015em] hover:opacity-80 text-left"
                            >
                              {habit.title}
                            </button>
                            {stats.neverMissTwice && (
                              <span className="nmt-badge px-2 py-0.5 rounded-full text-[9.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                Never miss twice
                              </span>
                            )}
                            {status === 'floor' && (
                              <span className="text-[11px] font-medium text-[var(--amber)]">· Floor win</span>
                            )}
                            {status === 'missed' && (
                              <span className="text-[11px] font-medium text-[var(--danger)]">
                                · Missed{log?.missReason ? ` (${log.missReason})` : ''}
                              </span>
                            )}
                            {status === 'freeze' && (
                              <span className="text-[11px] font-medium text-[var(--freeze)] inline-flex items-center gap-1">
                                · <ShieldCheck className="w-3 h-3" /> Frozen
                              </span>
                            )}
                            {weeklyProg && (
                              <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                                · {weeklyProg.done}/{weeklyProg.target} wk
                              </span>
                            )}
                          </div>

                          {habit.type !== 'binary' && (
                            <div className="mt-2 flex items-center gap-3">
                              {editingQtyId === habit.id ? (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    setHabitValue(habit.id, activeDate, Number(editingQtyVal) || 0);
                                    setEditingQtyId(null);
                                  }}
                                  className="inline-flex items-center gap-1"
                                >
                                  <input
                                    type="number"
                                    min={0}
                                    autoFocus
                                    value={editingQtyVal}
                                    onChange={(e) => setEditingQtyVal(e.target.value)}
                                    onBlur={() => {
                                      setHabitValue(habit.id, activeDate, Number(editingQtyVal) || 0);
                                      setEditingQtyId(null);
                                    }}
                                    className="os-input w-16 px-2 py-0.5 text-xs font-mono-num"
                                  />
                                  <span className="text-[11px] text-[var(--text-muted)]">
                                    / {habit.target} {habit.unit}
                                  </span>
                                </form>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingQtyId(habit.id);
                                    setEditingQtyVal(String(log?.value ?? 0));
                                  }}
                                  className="font-mono-num text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text)]"
                                >
                                  {log?.value ?? 0} / {habit.target} {habit.unit}
                                </button>
                              )}
                              <div className="flex-1 max-w-[140px] h-[3.5px] rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{ width: `${qtyPct}%`, backgroundColor: qtyPct >= 100 ? hex : 'var(--amber)' }}
                                />
                              </div>
                            </div>
                          )}

                          <p className="mt-1.5 text-[12px] text-[var(--text-muted)] truncate">
                            {habit.cueTrigger ? `${habit.cueTrigger} → ` : ''}
                            <span className={cn(energyMode === 'low' ? 'text-[var(--amber)] font-medium' : 'text-[var(--text-secondary)]')}>
                              {habit.floorDescription}
                            </span>
                          </p>
                          {log?.note && editingNoteId !== habit.id && (
                            <p className="mt-1.5 text-[11.5px] italic text-[var(--text-secondary)]">“{log.note}”</p>
                          )}
                          {editingNoteId === habit.id && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                setHabitLogNote(habit.id, activeDate, noteDraft);
                                setEditingNoteId(null);
                              }}
                              className="mt-2 flex gap-1.5"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={noteDraft}
                                onChange={(e) => setNoteDraft(e.target.value)}
                                placeholder="Add context note…"
                                className="os-input flex-1 px-3 py-1.5 text-[11.5px] rounded-full"
                              />
                              <button type="submit" className="os-btn-secondary px-3 py-1 text-[11px]">Save</button>
                            </form>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <div className="display-num text-[24px]" style={{ color: hex }}>
                            {stats.habitStrength}
                            <span className="text-[11px] text-[var(--text-muted)] ml-0.5">%</span>
                          </div>
                          <div className="inline-flex items-center gap-1 font-mono-num text-[10.5px] text-[var(--text-muted)] mt-1">
                            <Flame className={cn('w-3 h-3', stats.currentStreak > 0 ? 'text-[var(--amber)]' : 'opacity-40')} />
                            {stats.currentStreak}d
                          </div>
                        </div>
                      </div>

                      {/* Quiet Action Line */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-11">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (status === 'floor') clearHabitLog(habit.id, activeDate);
                              else {
                                if (data.settings.soundEnabled) playCheckPop();
                                setHabitStatus(habit.id, activeDate, 'floor');
                              }
                            }}
                            className={cn(
                              'px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors',
                              status === 'floor'
                                ? 'bg-[var(--amber)] text-black'
                                : energyMode === 'low'
                                ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                                : 'text-[var(--text-muted)] hover:text-[var(--amber)] hover:bg-[var(--amber-soft)]'
                            )}
                          >
                            2m floor
                          </button>
                          <button
                            type="button"
                            onClick={() => setMissTarget(habit)}
                            className={cn(
                              'px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors',
                              status === 'missed'
                                ? 'bg-[var(--danger)] text-white'
                                : 'text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)]'
                            )}
                          >
                            {status === 'missed' ? 'Edit miss' : 'Miss'}
                          </button>
                          {habit.type === 'timed' && status !== 'full' && (
                            <button
                              type="button"
                              onClick={() => {
                                if (data.settings.soundEnabled) playCheckPop();
                                setHabitStatus(habit.id, activeDate, 'full');
                              }}
                              className="px-2.5 py-1 rounded-full text-[11px] font-medium hover:bg-[var(--surface-subtle)] transition-colors"
                              style={{ color: hex }}
                            >
                              Done
                            </button>
                          )}
                          {log && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(editingNoteId === habit.id ? null : habit.id);
                                setNoteDraft(log.note ?? '');
                              }}
                              title="Add context note"
                              aria-label={`Add note for ${habit.title}`}
                              className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-subtle)] transition-colors"
                            >
                              <MessageSquare className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        {stats.availableFreezes >= 1 && !status ? (
                          <button
                            type="button"
                            onClick={() => applyStreakFreeze(habit.id, activeDate)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--freeze-soft)] text-[var(--freeze)] hover:opacity-85 transition"
                          >
                            <Shield className="w-3 h-3" />
                            Use freeze
                          </button>
                        ) : (
                          <span className="text-[10.5px] font-mono-num text-[var(--text-muted)]">
                            {stats.availableFreezes >= 1 ? '1 freeze ready' : `${stats.daysTowardFreeze}/14d to freeze`}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-5 min-w-0 space-y-6">
          {/* Quick Brain Dump */}
          <section className="os-card p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[15px] font-medium tracking-[-0.02em]">Quick Capture</h2>
              <button
                type="button"
                onClick={() => setActiveTab('plan')}
                className="inline-flex items-center gap-1 text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
              >
                Inbox ({data.inbox.length}) <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
            <form onSubmit={handleDumpSubmit} className="flex gap-2">
              <input
                type="text"
                value={dumpText}
                onChange={(e) => setDumpText(e.target.value)}
                placeholder="Offload a stray thought…"
                className="os-input flex-1 px-4 py-2.5 text-[12.5px] rounded-full"
              />
              <button type="submit" disabled={!dumpText.trim()} aria-label="Capture brain dump item" className="os-btn-primary w-10 h-10 inline-flex items-center justify-center shrink-0">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
            {data.inbox.length > 0 && (
              <div className="os-list border-t border-[var(--hairline)] pt-1">
                {data.inbox.slice(0, 2).map((item) => (
                  <div key={item.id} className="flex items-center gap-2.5 py-2.5 text-[12.5px] text-[var(--text-secondary)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-muted)] shrink-0 opacity-50" />
                    <span className="truncate flex-1">{item.text}</span>
                    {item.tag && <span className="text-[10.5px] text-[var(--amber)] shrink-0">{item.tag}</span>}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Quit Vices */}
          <section className="os-card overflow-hidden">
            <div className="px-6 pt-6 pb-4 flex items-baseline justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-medium tracking-[-0.02em]">Quit Vices</h2>
                <p className="text-[12px] text-[var(--text-muted)] mt-0.5">Clean clocks &amp; cravings defeated.</p>
              </div>
              <button type="button" onClick={() => onOpenHabitModal('vice')} className="os-btn-secondary px-3 py-1 text-[11.5px] inline-flex items-center gap-1 shrink-0">
                <Plus className="w-3 h-3" />
                Vice
              </button>
            </div>

            {vices.length === 0 ? (
              <p className="px-6 py-6 border-t border-[var(--hairline)] text-[12.5px] text-[var(--text-muted)]">No vices tracked yet.</p>
            ) : (
              <div className="os-list border-t border-[var(--hairline)]">
                {vices.map(({ habit, clean, dayLog }) => {
                  const relapsed = dayLog?.status === 'relapse';
                  const hex = getHabitColorHex(habit.color);
                  return (
                    <div key={habit.id} className="px-6 py-5 space-y-3.5 transition-colors hover:bg-[var(--card-hover)]">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: relapsed ? 'var(--danger)' : hex }}
                            />
                            <button type="button" onClick={() => onOpenHabitModal('vice', habit)} className="text-[14px] font-medium hover:opacity-80 text-left truncate">
                              {habit.title}
                            </button>
                          </div>
                          <p className="text-[11.5px] text-[var(--text-muted)] truncate mt-1 pl-4">
                            {clean.lastTrigger ? `Last trigger: ${clean.lastTrigger}` : habit.cueTrigger || 'Holding steady'}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="display-num text-[28px]" style={{ color: relapsed ? 'var(--danger)' : hex }}>
                            {formatCleanDuration(clean.cleanMs)}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] mt-1">clean</div>
                        </div>
                      </div>

                      {(clean.minutesSaved > 0 || clean.moneySaved > 0 || (habit.urgesSurfed ?? 0) > 0) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-num text-[var(--text-muted)]">
                          {clean.minutesSaved > 0 && (
                            <span className="text-[var(--sky)]">+{(clean.minutesSaved / 60).toFixed(1)}h</span>
                          )}
                          {clean.moneySaved > 0 && (
                            <span className="text-[var(--amber)]">+{currency}{clean.moneySaved.toLocaleString()}</span>
                          )}
                          {(habit.urgesSurfed ?? 0) > 0 && (
                            <span>{habit.urgesSurfed} surfed</span>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => onOpenSOS(habit.id)} className="py-2 rounded-full bg-[var(--sky-soft)] hover:opacity-85 text-[var(--sky)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition">
                          <Waves className="w-3.5 h-3.5" />
                          SOS Breathe
                        </button>
                        <button type="button" onClick={() => setRelapseTarget(habit)} className="py-2 rounded-full bg-[var(--danger-soft)] hover:opacity-85 text-[var(--danger)] text-[12px] font-medium transition">
                          Log relapse
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Today's Rhythm */}
          <section className="os-card overflow-hidden">
            <div className="px-6 pt-6 pb-4 flex items-baseline justify-between">
              <h2 className="text-[15px] font-medium tracking-[-0.02em]">Daily Rhythm</h2>
              <button type="button" onClick={() => setActiveTab('plan')} className="inline-flex items-center gap-1 text-[11.5px] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors">
                Edit <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
            <div className="os-list border-t border-[var(--hairline)]">
              {TIME_BLOCKS.map((tb) => {
                const isLive = !isPastDay && liveBlock === tb.id;
                const blockMits = dayMits.filter((m) => m.timeBlock === tb.id);
                const blockHabits = scheduledHabits.filter((s) => s.habit.timeBlock === tb.id);
                return (
                  <div
                    key={tb.id}
                    className={cn('px-6 py-3.5 flex gap-3 items-center', isLive && 'bg-[var(--surface-subtle)]/70')}
                  >
                    <div className="w-[90px] shrink-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn('w-1.5 h-1.5 rounded-full shrink-0', isLive && 'animate-pulse')}
                          style={{ backgroundColor: tb.color }}
                        />
                        <span className="text-[12px] font-medium">{tb.label}</span>
                      </div>
                      <div className="text-[10px] font-mono-num text-[var(--text-muted)] mt-0.5 pl-3.5">
                        {isLive ? <span className="text-[var(--accent)]">Now</span> : tb.window.split(' – ')[0]}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0 text-[12px] text-[var(--text-secondary)] truncate">
                      {blockMits.length + blockHabits.length === 0 ? (
                        <span className="text-[var(--text-muted)]">Open</span>
                      ) : (
                        [
                          ...blockMits.map((m) => m.title),
                          ...blockHabits.map((h) => h.habit.title),
                        ].join(' · ')
                      )}
                    </div>
                    {blockHabits.length > 0 && !isPastDay && (
                      <button
                        type="button"
                        onClick={() => onStartRoutine(tb.id)}
                        className="px-2.5 py-1 rounded-full bg-[var(--surface-subtle)] hover:bg-[var(--card-elevated)] text-[11px] font-medium inline-flex items-center gap-1 shrink-0 transition"
                        style={{ color: tb.color }}
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        Run
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {missTarget && (
        <MissReasonPopover
          habitTitle={missTarget.title}
          currentReason={getHabitLog(data, missTarget.id, activeDate)?.missReason}
          onSelect={(reason: MissReason) =>
            setHabitStatus(missTarget.id, activeDate, 'missed', { missReason: reason })
          }
          onClear={() => clearHabitLog(missTarget.id, activeDate)}
          onClose={() => setMissTarget(null)}
        />
      )}
      {relapseTarget && (
        <RelapsePopover
          viceTitle={relapseTarget.title}
          onConfirm={(trigger) => logRelapse(relapseTarget.id, trigger, activeDate)}
          onClose={() => setRelapseTarget(null)}
        />
      )}
    </div>
  );
}

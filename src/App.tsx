import { useCallback, useEffect, useState } from 'react';
import type { Habit, HabitMode, TabId, TimeBlockSlot } from './types/models';
import { AppProvider, useAppState } from './hooks/useAppState';
import { useTimer } from './hooks/useTimer';
import { Layout } from './components/Layout';
import { FocusTimerModal } from './components/FocusTimer';
import { HabitModal } from './components/HabitModal';
import { QuickAddModal } from './components/QuickAddModal';
import { NightShutdown } from './components/NightShutdown';
import { SettingsModal } from './components/SettingsModal';
import { CommandPalette } from './components/CommandPalette';
import { RoutinePlayer } from './components/RoutinePlayer';
import { UrgeSurfModal } from './components/UrgeSurfModal';
import { ToastContainer } from './components/Toast';
import { TodayView } from './views/TodayView';
import { HabitsView } from './views/HabitsView';
import { PlanView } from './views/PlanView';
import { AnalyticsView } from './views/AnalyticsView';
import { ReviewView } from './views/ReviewView';
import { getViceCleanMs, isHabitScheduledOn } from './utils/engine';

const TAB_KEYS: Record<string, TabId> = {
  '1': 'today',
  '2': 'habits',
  '3': 'plan',
  '4': 'analytics',
  '5': 'review',
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (target.isContentEditable) return true;
  return false;
}

function AppShell() {
  const {
    data,
    today,
    ready,
    activeTab,
    setActiveTab,
    addTimedHabitMinutes,
    recordTimerSession,
    recordUrgeSurfed,
    undo,
    notify,
  } = useAppState();

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [shutdownOpen, setShutdownOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [routineSlot, setRoutineSlot] = useState<TimeBlockSlot | null>(null);
  const [sosHabitId, setSosHabitId] = useState<string | null>(null);
  const [habitModal, setHabitModal] = useState<{ mode: HabitMode; existing?: Habit } | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab]);

  const handleTimerComplete = useCallback(
    ({
      habitId,
      mitId,
      mode,
      durationSeconds,
      startedAt,
      endedAt,
    }: {
      habitId: string | null;
      mitId: string | null;
      mode: 'pomodoro' | 'stopwatch';
      durationSeconds: number;
      startedAt: number;
      endedAt: number;
    }) => {
      if (habitId) {
        const mins = Math.max(1, Math.round(durationSeconds / 60));
        addTimedHabitMinutes(habitId, today, mins, mode, startedAt, endedAt, durationSeconds);
      } else {
        recordTimerSession(null, mitId, mode, durationSeconds, startedAt, endedAt);
        notify(`Logged ${Math.max(1, Math.round(durationSeconds / 60))}m focus session.`, 'emerald');
      }
    },
    [addTimedHabitMinutes, recordTimerSession, notify, today]
  );

  const timer = useTimer({
    defaultFocusMin: data.settings.pomodoroFocusMin,
    defaultBreakMin: data.settings.pomodoroBreakMin,
    soundEnabled: data.settings.soundEnabled,
    onComplete: handleTimerComplete,
  });

  // Global Keyboard Shortcuts: Cmd/Ctrl+K (palette), Cmd/Ctrl+Z (undo), N, Space, S, 1-5
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !isTypingTarget(e.target)) {
        e.preventDefault();
        undo();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;

      const key = e.key.toLowerCase();
      if (key in TAB_KEYS) {
        e.preventDefault();
        setActiveTab(TAB_KEYS[key]);
        setQuickAddOpen(false);
        setSettingsOpen(false);
        setShutdownOpen(false);
        setPaletteOpen(false);
        setHabitModal(null);
        return;
      }

      if (key === 'n') {
        e.preventDefault();
        setShutdownOpen(false);
        setSettingsOpen(false);
        setPaletteOpen(false);
        setHabitModal(null);
        setQuickAddOpen((v) => !v);
        return;
      }

      if (key === 's') {
        e.preventDefault();
        setQuickAddOpen(false);
        setSettingsOpen(false);
        setPaletteOpen(false);
        setHabitModal(null);
        setShutdownOpen((v) => !v);
        return;
      }

      if (e.code === 'Space' && !quickAddOpen && !shutdownOpen && !settingsOpen && !habitModal && !paletteOpen && !routineSlot && !sosHabitId) {
        e.preventDefault();
        timer.toggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setActiveTab, quickAddOpen, shutdownOpen, settingsOpen, habitModal, paletteOpen, routineSlot, sosHabitId, timer, undo]);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[var(--text)] text-[var(--bg)] flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
              <path d="M12 3v18M5 12h14" />
            </svg>
          </div>
          <span className="text-[11px] font-mono-num tracking-[0.18em] text-[var(--text-muted)] uppercase">
            Initializing AXIS
          </span>
        </div>
      </div>
    );
  }

  const routineHabits = routineSlot
    ? data.habits.filter(
        (h) => !h.archived && !h.paused && h.mode === 'build' && h.timeBlock === routineSlot && isHabitScheduledOn(h, today, data)
      )
    : [];
  const sosVice = sosHabitId ? data.habits.find((h) => h.id === sosHabitId) : undefined;
  const sosStats = sosVice ? getViceCleanMs(data, sosVice) : null;

  return (
    <>
      <Layout
        timer={timer}
        onOpenQuickAdd={() => setQuickAddOpen(true)}
        onOpenShutdown={() => setShutdownOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenCommandPalette={() => setPaletteOpen(true)}
      >
        {activeTab === 'today' && (
          <TodayView
            timer={timer}
            onOpenHabitModal={(mode, existing) => setHabitModal({ mode, existing })}
            onOpenShutdown={() => setShutdownOpen(true)}
            onStartRoutine={(slot) => setRoutineSlot(slot)}
            onOpenSOS={(viceId) => setSosHabitId(viceId)}
          />
        )}
        {activeTab === 'habits' && (
          <HabitsView
            onOpenHabitModal={(mode, existing) => setHabitModal({ mode, existing })}
          />
        )}
        {activeTab === 'plan' && <PlanView />}
        {activeTab === 'analytics' && <AnalyticsView />}
        {activeTab === 'review' && <ReviewView />}
      </Layout>

      <FocusTimerModal timer={timer} />

      {quickAddOpen && (
        <QuickAddModal
          onClose={() => setQuickAddOpen(false)}
          onOpenFullHabitModal={(mode) => setHabitModal({ mode })}
        />
      )}

      {habitModal && (
        <HabitModal
          defaultMode={habitModal.mode}
          existing={habitModal.existing}
          onClose={() => setHabitModal(null)}
        />
      )}

      {shutdownOpen && <NightShutdown onClose={() => setShutdownOpen(false)} />}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}

      {paletteOpen && (
        <CommandPalette
          onClose={() => setPaletteOpen(false)}
          onOpenQuickAdd={() => setQuickAddOpen(true)}
          onOpenShutdown={() => setShutdownOpen(true)}
          onOpenTimer={() => timer.setIsOpen(true)}
          onStartRoutine={(slot) => setRoutineSlot(slot)}
          onStartHabitTimer={(hId, min) => timer.launchForHabit(hId, min)}
          onOpenSOS={(vId) => setSosHabitId(vId)}
        />
      )}

      {routineSlot && routineHabits.length > 0 && (
        <RoutinePlayer
          slot={routineSlot}
          habits={routineHabits}
          onClose={() => setRoutineSlot(null)}
        />
      )}

      {sosVice && sosStats && (
        <UrgeSurfModal
          vice={sosVice}
          cleanMs={sosStats.cleanMs}
          moneySaved={sosStats.moneySaved}
          minutesSaved={sosStats.minutesSaved}
          currencySymbol={data.settings.currencySymbol || '₹'}
          onSurfed={() => recordUrgeSurfed(sosVice.id)}
          onClose={() => setSosHabitId(null)}
        />
      )}

      <ToastContainer />
    </>
  );
}

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;

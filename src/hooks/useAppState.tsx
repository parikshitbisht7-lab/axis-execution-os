import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createEmptyAppData,
  type AccentTheme,
  type AppData,
  type AppSettings,
  type EnergyMode,
  type FutureLetter,
  type Goal,
  type Habit,
  type HabitLogStatus,
  type MIT,
  type MissReason,
  type TabId,
  type TimeBlockSlot,
  type WeeklyReview,
} from '../types/models';
import {
  clearPersistedData,
  loadAppData,
  saveAppData,
} from '../db/storage';
import { generateDemoData } from '../db/seedDemo';
import { addDays, toLocalDateStr, uid } from '../utils/dates';
import { computeHabitStats, isHabitWin, logKey } from '../utils/engine';
import { playCheckPop, playSuccessChord } from '../utils/audio';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'emerald' | 'amber' | 'danger' | 'neutral';
}

interface AppContextValue {
  data: AppData;
  today: string;
  ready: boolean;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  // Goals (max 3 active)
  addGoal: (input: Omit<Goal, 'id' | 'createdAt' | 'status' | 'endDate'>) => boolean;
  updateGoal: (id: string, patch: Partial<Goal>) => boolean;
  deleteGoal: (id: string) => void;
  // Habits & Vices
  addHabit: (input: Omit<Habit, 'id' | 'sortOrder' | 'archived' | 'createdAt'>) => void;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleArchiveHabit: (id: string) => void;
  togglePauseHabit: (id: string) => void;
  recordUrgeSurfed: (habitId: string) => void;
  lockMorningPledge: (intention?: string) => void;
  // Habit Logging
  setHabitStatus: (
    habitId: string,
    date: string,
    status: HabitLogStatus,
    opts?: { value?: number; missReason?: MissReason; note?: string }
  ) => void;
  setHabitLogNote: (habitId: string, date: string, note: string) => void;
  clearHabitLog: (habitId: string, date: string) => void;
  stepHabitValue: (habitId: string, date: string, delta: number) => void;
  setHabitValue: (habitId: string, date: string, value: number) => void;
  addTimedHabitMinutes: (
    habitId: string,
    date: string,
    minutes: number,
    mode: 'pomodoro' | 'stopwatch',
    startedAt: number,
    endedAt: number,
    durationSeconds: number
  ) => void;
  recordTimerSession: (
    habitId: string | null,
    mitId: string | null,
    mode: 'pomodoro' | 'stopwatch',
    durationSeconds: number,
    startedAt: number,
    endedAt: number
  ) => void;
  logRelapse: (habitId: string, trigger: string, date?: string) => void;
  applyStreakFreeze: (habitId: string, date: string) => boolean;
  // MITs (hard cap 3 per day)
  addMIT: (title: string, opts?: { date?: string; goalId?: string | null; timeBlock?: TimeBlockSlot | null }) => boolean;
  toggleMIT: (id: string) => void;
  updateMIT: (id: string, patch: Partial<MIT>) => void;
  deleteMIT: (id: string) => void;
  // Inbox
  addInboxItem: (text: string, goalId?: string | null, tag?: string) => void;
  deleteInboxItem: (id: string) => void;
  promoteInboxToMIT: (inboxId: string, date: string) => boolean;
  // Shutdown & Reviews
  saveShutdown: (input: {
    date?: string;
    energyRating: number;
    focusRating: number;
    takeaway: string;
    lockedTomorrowMitIds: string[];
  }) => void;
  saveWeeklyReview: (review: Omit<WeeklyReview, 'completedAt'>) => void;
  setEnergyMode: (date: string, mode: EnergyMode) => void;
  addFutureLetter: (input: { title: string; body: string; unlockDate: string }) => void;
  deleteFutureLetter: (id: string) => void;
  // Undo
  undo: () => void;
  canUndo: boolean;
  // Settings / Backup / Demo
  updateSettings: (patch: Partial<AppSettings>) => void;
  setAccentTheme: (accent: AccentTheme) => void;
  toggleTheme: () => void;
  loadDemo: () => void;
  clearAllData: () => Promise<void>;
  replaceAllData: (incoming: AppData) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function applyMitRollover(current: AppData, todayStr: string): { next: AppData; rolledCount: number; overflowedCount: number } {
  const cutoff = current.settings.lastRolloverDate ?? addDays(todayStr, -1);
  const overdue = current.mits
    .filter((m) => !m.completed && m.date < todayStr && m.date >= cutoff)
    .sort((a, b) => a.originalDate.localeCompare(b.originalDate) || a.createdAt - b.createdAt);

  if (overdue.length === 0) {
    if (current.settings.lastRolloverDate === todayStr) {
      return { next: current, rolledCount: 0, overflowedCount: 0 };
    }
    return {
      next: {
        ...current,
        settings: { ...current.settings, lastRolloverDate: todayStr },
      },
      rolledCount: 0,
      overflowedCount: 0,
    };
  }

  const todayMits = current.mits.filter((m) => m.date === todayStr);
  let slots = Math.max(0, 3 - todayMits.length);
  const movedIds = new Map<string, string>(); // id -> 'today' | 'inbox'
  const newInbox = [...current.inbox];
  let rolledCount = 0;
  let overflowedCount = 0;

  for (const m of overdue) {
    if (slots > 0) {
      movedIds.set(m.id, 'today');
      slots--;
      rolledCount++;
    } else {
      movedIds.set(m.id, 'inbox');
      newInbox.unshift({
        id: uid('inb'),
        text: m.title,
        createdAt: Date.now(),
        goalId: m.goalId,
        tag: `Delayed from ${m.originalDate}`,
        archived: false,
      });
      overflowedCount++;
    }
  }

  const updatedMits = current.mits
    .filter((m) => movedIds.get(m.id) !== 'inbox')
    .map((m) =>
      movedIds.get(m.id) === 'today'
        ? { ...m, date: todayStr }
        : m
    );

  return {
    next: {
      ...current,
      mits: updatedMits,
      inbox: newInbox,
      settings: { ...current.settings, lastRolloverDate: todayStr },
    },
    rolledCount,
    overflowedCount,
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => createEmptyAppData('dark'));
  const dataRef = useRef<AppData>(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState(() => toLocalDateStr());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const undoStackRef = useRef<AppData[]>([]);
  const saveTimerRef = useRef<number | null>(null);

  const pushUndo = useCallback((snapshot: AppData) => {
    undoStackRef.current = [...undoStackRef.current.slice(-14), snapshot];
    setCanUndo(true);
  }, []);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'neutral') => {
    const id = uid('t');
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Load initial persisted data and run MIT rollover
  useEffect(() => {
    let mounted = true;
    void loadAppData().then((loaded) => {
      if (!mounted) return;
      const nowToday = toLocalDateStr();
      const { next, rolledCount, overflowedCount } = applyMitRollover(loaded, nowToday);
      setData(next);
      setToday(nowToday);
      setReady(true);
      if (rolledCount > 0) {
        notify(
          `Rolled over ${rolledCount} unfinished MIT${rolledCount > 1 ? 's' : ''} to today${
            overflowedCount > 0 ? ` (${overflowedCount} moved to Inbox)` : ''
          }.`,
          'amber'
        );
      } else if (overflowedCount > 0) {
        notify(
          `${overflowedCount} overdue MIT${overflowedCount > 1 ? 's' : ''} moved to Inbox (Today capped at 3).`,
          'amber'
        );
      }
    });
    return () => {
      mounted = false;
    };
  }, [notify]);

  // Keep theme class, accent palette & meta theme-color in sync
  useEffect(() => {
    const isDark = data.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.setAttribute('data-accent', data.settings.accentTheme || 'emerald');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#060709' : '#F5F6F8');
  }, [data.settings.theme, data.settings.accentTheme]);

  // Persist to IndexedDB whenever data updates after initial load
  useEffect(() => {
    if (!ready) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void saveAppData(data);
    }, 80);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [data, ready]);

  // Check for midnight rollover every minute
  useEffect(() => {
    const interval = window.setInterval(() => {
      const nowToday = toLocalDateStr();
      if (nowToday !== today) {
        setToday(nowToday);
        setData((prev) => applyMitRollover(prev, nowToday).next);
      }
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [today]);

  const addGoal = useCallback(
    (input: Omit<Goal, 'id' | 'createdAt' | 'status' | 'endDate'>) => {
      const activeCount = dataRef.current.goals.filter((g) => g.status === 'active').length;
      if (activeCount >= 3) {
        notify('Hard cap: maximum 3 active North Star goals. Archive or complete one first.', 'amber');
        return false;
      }
      const goal: Goal = {
        ...input,
        id: uid('goal'),
        status: 'active',
        endDate: addDays(input.startDate, input.targetDays),
        createdAt: Date.now(),
      };
      setData((prev) => {
        if (prev.goals.filter((g) => g.status === 'active').length >= 3) return prev;
        return { ...prev, goals: [...prev.goals, goal] };
      });
      notify('North Star goal locked.', 'emerald');
      return true;
    },
    [notify]
  );

  const updateGoal = useCallback(
    (id: string, patch: Partial<Goal>) => {
      if (patch.status === 'active') {
        const otherActive = dataRef.current.goals.filter(
          (g) => g.status === 'active' && g.id !== id
        ).length;
        if (otherActive >= 3) {
          notify('Cannot reactivate: max 3 active goals allowed.', 'amber');
          return false;
        }
      }
      setData((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id !== id) return g;
          const merged = { ...g, ...patch };
          if (patch.startDate || patch.targetDays) {
            merged.endDate = addDays(merged.startDate, merged.targetDays);
          }
          return merged;
        }),
      }));
      return true;
    },
    [notify]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      pushUndo(dataRef.current);
      setData((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
        habits: prev.habits.map((h) => (h.goalId === id ? { ...h, goalId: null } : h)),
        mits: prev.mits.map((m) => (m.goalId === id ? { ...m, goalId: null } : m)),
        inbox: prev.inbox.map((i) => (i.goalId === id ? { ...i, goalId: null } : i)),
      }));
      notify('Goal deleted (Ctrl+Z to undo).', 'neutral');
    },
    [notify, pushUndo]
  );

  const addHabit = useCallback(
    (input: Omit<Habit, 'id' | 'sortOrder' | 'archived' | 'createdAt'>) => {
      setData((prev) => {
        const habit: Habit = {
          ...input,
          id: uid(input.mode === 'vice' ? 'vice' : 'hab'),
          sortOrder: prev.habits.length,
          archived: false,
          createdAt: today,
          viceStartAt: input.mode === 'vice' ? input.viceStartAt ?? Date.now() : undefined,
        };
        return { ...prev, habits: [...prev.habits, habit] };
      });
      notify(input.mode === 'vice' ? 'Quit Vice tracker added.' : 'Habit added.', 'emerald');
    },
    [notify, today]
  );

  const updateHabit = useCallback((id: string, patch: Partial<Habit>) => {
    setData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  }, []);

  const deleteHabit = useCallback(
    (id: string) => {
      pushUndo(dataRef.current);
      setData((prev) => {
        const nextLogs = { ...prev.habitLogs };
        for (const k of Object.keys(nextLogs)) {
          if (nextLogs[k].habitId === id) delete nextLogs[k];
        }
        return {
          ...prev,
          habits: prev.habits.filter((h) => h.id !== id),
          habitLogs: nextLogs,
        };
      });
      notify('Removed tracker (Ctrl+Z to undo).', 'neutral');
    },
    [notify, pushUndo]
  );

  const toggleArchiveHabit = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, archived: !h.archived } : h)),
    }));
  }, []);

  const setHabitStatus = useCallback(
    (
      habitId: string,
      date: string,
      status: HabitLogStatus,
      opts?: { value?: number; missReason?: MissReason; note?: string }
    ) => {
      setData((prev) => {
        const habit = prev.habits.find((h) => h.id === habitId);
        if (!habit) return prev;
        const key = logKey(habitId, date);
        const existing = prev.habitLogs[key];
        const value =
          opts?.value !== undefined
            ? opts.value
            : status === 'full'
            ? habit.target
            : status === 'floor'
            ? existing && existing.value > 0
              ? existing.value
              : habit.type === 'binary'
              ? 1
              : Math.max(1, Math.round(habit.target * 0.2))
            : status === 'missed'
            ? existing?.value ?? 0
            : 0;

        return {
          ...prev,
          habitLogs: {
            ...prev.habitLogs,
            [key]: {
              id: key,
              habitId,
              date,
              status,
              value,
              missReason: status === 'missed' ? opts?.missReason : undefined,
              note: opts?.note ?? existing?.note,
              updatedAt: Date.now(),
            },
          },
        };
      });
    },
    []
  );

  const clearHabitLog = useCallback((habitId: string, date: string) => {
    setData((prev) => {
      const key = logKey(habitId, date);
      if (!prev.habitLogs[key]) return prev;
      const next = { ...prev.habitLogs };
      delete next[key];
      return { ...prev, habitLogs: next };
    });
  }, []);

  const stepHabitValue = useCallback((habitId: string, date: string, delta: number) => {
    setData((prev) => {
      const habit = prev.habits.find((h) => h.id === habitId);
      if (!habit) return prev;
      const key = logKey(habitId, date);
      const existing = prev.habitLogs[key];
      const currentVal = existing?.value ?? 0;
      const nextVal = Math.max(0, Math.round((currentVal + delta) * 10) / 10);

      if (nextVal === 0 && !existing?.missReason) {
        const nextLogs = { ...prev.habitLogs };
        delete nextLogs[key];
        return { ...prev, habitLogs: nextLogs };
      }

      const nextStatus: HabitLogStatus =
        nextVal >= habit.target ? 'full' : nextVal > 0 ? 'floor' : 'missed';

      return {
        ...prev,
        habitLogs: {
          ...prev.habitLogs,
          [key]: {
            id: key,
            habitId,
            date,
            status: nextStatus,
            value: nextVal,
            updatedAt: Date.now(),
          },
        },
      };
    });
  }, []);

  const setHabitValue = useCallback((habitId: string, date: string, value: number) => {
    setData((prev) => {
      const habit = prev.habits.find((h) => h.id === habitId);
      if (!habit) return prev;
      const key = logKey(habitId, date);
      const safeVal = Math.max(0, value);
      if (safeVal === 0) {
        const nextLogs = { ...prev.habitLogs };
        delete nextLogs[key];
        return { ...prev, habitLogs: nextLogs };
      }
      const status: HabitLogStatus = safeVal >= habit.target ? 'full' : 'floor';
      return {
        ...prev,
        habitLogs: {
          ...prev.habitLogs,
          [key]: {
            id: key,
            habitId,
            date,
            status,
            value: safeVal,
            updatedAt: Date.now(),
          },
        },
      };
    });
  }, []);

  const addTimedHabitMinutes = useCallback(
    (
      habitId: string,
      date: string,
      minutes: number,
      mode: 'pomodoro' | 'stopwatch',
      startedAt: number,
      endedAt: number,
      durationSeconds: number
    ) => {
      const addedMins = Math.max(1, Math.round(minutes));
      setData((prev) => {
        const habit = prev.habits.find((h) => h.id === habitId);
        const sessions = [
          ...prev.timerSessions,
          {
            id: uid('ts'),
            habitId,
            mitId: null,
            mode,
            durationSeconds,
            date,
            startedAt,
            endedAt,
          },
        ];
        if (!habit) {
          return { ...prev, timerSessions: sessions };
        }
        const key = logKey(habitId, date);
        const existing = prev.habitLogs[key];
        const prevVal = existing && isHabitWin(existing.status) ? existing.value : 0;
        const total = prevVal + addedMins;
        const status: HabitLogStatus = total >= habit.target ? 'full' : 'floor';
        return {
          ...prev,
          timerSessions: sessions,
          habitLogs: {
            ...prev.habitLogs,
            [key]: {
              id: key,
              habitId,
              date,
              status,
              value: total,
              updatedAt: Date.now(),
            },
          },
        };
      });
      notify(`Logged +${addedMins}m to timed habit.`, 'emerald');
    },
    [notify]
  );

  const recordTimerSession = useCallback(
    (
      habitId: string | null,
      mitId: string | null,
      mode: 'pomodoro' | 'stopwatch',
      durationSeconds: number,
      startedAt: number,
      endedAt: number
    ) => {
      if (durationSeconds < 15) return;
      setData((prev) => ({
        ...prev,
        timerSessions: [
          ...prev.timerSessions,
          {
            id: uid('ts'),
            habitId,
            mitId,
            mode,
            durationSeconds,
            date: today,
            startedAt,
            endedAt,
          },
        ],
      }));
    },
    [today]
  );

  const logRelapse = useCallback(
    (habitId: string, trigger: string, date?: string) => {
      const targetDate = date ?? today;
      const now = Date.now();
      setData((prev) => {
        const key = logKey(habitId, targetDate);
        const existing = prev.habitLogs[key];
        const relapses = [
          ...(existing?.relapses ?? []),
          { at: now, trigger: trigger.trim() || 'Unspecified' },
        ];
        return {
          ...prev,
          habitLogs: {
            ...prev.habitLogs,
            [key]: {
              id: key,
              habitId,
              date: targetDate,
              status: 'relapse',
              value: relapses.length,
              relapseTrigger: trigger.trim() || 'Unspecified',
              relapseAt: now,
              relapses,
              updatedAt: now,
            },
          },
        };
      });
      notify(`Relapse logged (${trigger || 'Unspecified'}). Reset & rebuild.`, 'danger');
    },
    [notify, today]
  );

  const applyStreakFreeze = useCallback(
    (habitId: string, date: string) => {
      const habit = dataRef.current.habits.find((h) => h.id === habitId);
      if (!habit || habit.mode === 'vice') {
        notify('No freeze available. Earn 1 freeze per 14-day streak.', 'amber');
        return false;
      }
      const stats = computeHabitStats(dataRef.current, habit, today);
      if (stats.availableFreezes < 1) {
        notify('No freeze available. Earn 1 freeze per 14-day streak.', 'amber');
        return false;
      }
      setData((prev) => {
        const key = logKey(habitId, date);
        return {
          ...prev,
          habitLogs: {
            ...prev.habitLogs,
            [key]: {
              id: key,
              habitId,
              date,
              status: 'freeze',
              value: 0,
              updatedAt: Date.now(),
            },
          },
        };
      });
      notify('Streak Freeze applied. Next freeze requires a new 14-day streak.', 'neutral');
      return true;
    },
    [notify, today]
  );

  const addMIT = useCallback(
    (
      title: string,
      opts?: { date?: string; goalId?: string | null; timeBlock?: TimeBlockSlot | null }
    ) => {
      const trimmed = title.trim();
      if (!trimmed) return false;
      const targetDate = opts?.date ?? today;
      const countOnDate = dataRef.current.mits.filter((m) => m.date === targetDate).length;
      if (countOnDate >= 3) {
        notify('Hard cap: max 3 MITs per day. Finish or drop one first.', 'amber');
        return false;
      }
      const mit: MIT = {
        id: uid('mit'),
        title: trimmed,
        date: targetDate,
        originalDate: targetDate,
        completed: false,
        goalId: opts?.goalId ?? null,
        timeBlock: opts?.timeBlock ?? null,
        createdAt: Date.now(),
        sortOrder: countOnDate,
      };
      setData((prev) => {
        if (prev.mits.filter((m) => m.date === targetDate).length >= 3) return prev;
        return { ...prev, mits: [...prev.mits, mit] };
      });
      notify(
        targetDate === today ? 'MIT locked for today.' : `MIT locked for ${targetDate}.`,
        'emerald'
      );
      return true;
    },
    [notify, today]
  );

  const toggleMIT = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      mits: prev.mits.map((m) =>
        m.id === id
          ? {
              ...m,
              completed: !m.completed,
              completedAt: !m.completed ? Date.now() : undefined,
            }
          : m
      ),
    }));
  }, []);

  const updateMIT = useCallback((id: string, patch: Partial<MIT>) => {
    setData((prev) => ({
      ...prev,
      mits: prev.mits.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }, []);

  const deleteMIT = useCallback(
    (id: string) => {
      pushUndo(dataRef.current);
      setData((prev) => ({
        ...prev,
        mits: prev.mits.filter((m) => m.id !== id),
      }));
      notify('MIT removed (Ctrl+Z to undo).', 'neutral');
    },
    [notify, pushUndo]
  );

  const addInboxItem = useCallback(
    (text: string, goalId?: string | null, tag?: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setData((prev) => ({
        ...prev,
        inbox: [
          {
            id: uid('inb'),
            text: trimmed,
            createdAt: Date.now(),
            goalId: goalId ?? null,
            tag,
            archived: false,
          },
          ...prev.inbox,
        ],
      }));
      notify('Captured in Brain Dump.', 'neutral');
    },
    [notify]
  );

  const deleteInboxItem = useCallback(
    (id: string) => {
      pushUndo(dataRef.current);
      setData((prev) => ({
        ...prev,
        inbox: prev.inbox.filter((i) => i.id !== id),
      }));
      notify('Item removed (Ctrl+Z to undo).', 'neutral');
    },
    [notify, pushUndo]
  );

  const promoteInboxToMIT = useCallback(
    (inboxId: string, date: string) => {
      const item = dataRef.current.inbox.find((i) => i.id === inboxId);
      if (!item) return false;
      const countOnDate = dataRef.current.mits.filter((m) => m.date === date).length;
      if (countOnDate >= 3) {
        notify('Day already has 3 MITs. Clear a slot first.', 'amber');
        return false;
      }
      setData((prev) => {
        if (prev.mits.filter((m) => m.date === date).length >= 3) return prev;
        return {
          ...prev,
          inbox: prev.inbox.filter((i) => i.id !== inboxId),
          mits: [
            ...prev.mits,
            {
              id: uid('mit'),
              title: item.text,
              date,
              originalDate: date,
              completed: false,
              goalId: item.goalId,
              timeBlock: null,
              createdAt: Date.now(),
              sortOrder: countOnDate,
            },
          ],
        };
      });
      notify(`Promoted to ${date === today ? "Today's" : date} Top 3 MITs.`, 'emerald');
      return true;
    },
    [notify, today]
  );

  const saveShutdown = useCallback(
    (input: {
      date?: string;
      energyRating: number;
      focusRating: number;
      takeaway: string;
      lockedTomorrowMitIds: string[];
    }) => {
      const target = input.date ?? today;
      setData((prev) => ({
        ...prev,
        shutdowns: {
          ...prev.shutdowns,
          [target]: {
            date: target,
            completedAt: Date.now(),
            energyRating: input.energyRating,
            focusRating: input.focusRating,
            takeaway: input.takeaway.trim(),
            lockedTomorrowMitIds: input.lockedTomorrowMitIds,
          },
        },
      }));
      notify('Night Shutdown complete. Tomorrow is locked.', 'emerald');
    },
    [notify, today]
  );

  const saveWeeklyReview = useCallback(
    (review: Omit<WeeklyReview, 'completedAt'>) => {
      setData((prev) => ({
        ...prev,
        reviews: {
          ...prev.reviews,
          [review.weekKey]: {
            ...review,
            completedAt: Date.now(),
          },
        },
      }));
      notify('Weekly Review saved.', 'emerald');
    },
    [notify]
  );

  const togglePauseHabit = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === id ? { ...h, paused: !h.paused } : h)),
      }));
      notify('Habit pause state updated (streak & strength preserved).', 'neutral');
    },
    [notify]
  );

  const recordUrgeSurfed = useCallback(
    (habitId: string) => {
      setData((prev) => ({
        ...prev,
        habits: prev.habits.map((h) =>
          h.id === habitId ? { ...h, urgesSurfed: (h.urgesSurfed ?? 0) + 1 } : h
        ),
      }));
      if (dataRef.current.settings.soundEnabled) playSuccessChord();
      notify('Craving wave defeated! +1 urge survived.', 'emerald');
    },
    [notify]
  );

  const lockMorningPledge = useCallback(
    (intention?: string) => {
      setData((prev) => ({
        ...prev,
        morningPledges: {
          ...prev.morningPledges,
          [today]: {
            date: today,
            at: Date.now(),
            intention: intention?.trim() || 'Show up fully & protect standards.',
          },
        },
      }));
      if (dataRef.current.settings.soundEnabled) playCheckPop();
      notify('Daily pledge locked in.', 'emerald');
    },
    [notify, today]
  );

  const setHabitLogNote = useCallback((habitId: string, date: string, note: string) => {
    setData((prev) => {
      const key = logKey(habitId, date);
      const existing = prev.habitLogs[key];
      if (!existing) return prev;
      return {
        ...prev,
        habitLogs: {
          ...prev.habitLogs,
          [key]: { ...existing, note: note.trim() || undefined, updatedAt: Date.now() },
        },
      };
    });
  }, []);

  const setEnergyMode = useCallback(
    (date: string, mode: EnergyMode) => {
      setData((prev) => ({
        ...prev,
        energyModes: { ...prev.energyModes, [date]: mode },
      }));
      notify(
        mode === 'low'
          ? 'Low Battery Mode: 2m Floors prioritized to protect momentum.'
          : mode === 'peak'
          ? 'Peak Energy Mode: Push hard on full targets & MITs.'
          : 'Steady Mode locked.',
        mode === 'low' ? 'amber' : 'emerald'
      );
    },
    [notify]
  );

  const addFutureLetter = useCallback(
    (input: { title: string; body: string; unlockDate: string }) => {
      const letter: FutureLetter = {
        id: uid('let'),
        title: input.title.trim(),
        body: input.body.trim(),
        createdDate: today,
        unlockDate: input.unlockDate,
        createdAt: Date.now(),
      };
      setData((prev) => ({
        ...prev,
        futureLetters: [letter, ...prev.futureLetters],
      }));
      notify(`Time capsule sealed until ${input.unlockDate}.`, 'emerald');
    },
    [notify, today]
  );

  const deleteFutureLetter = useCallback(
    (id: string) => {
      pushUndo(dataRef.current);
      setData((prev) => ({
        ...prev,
        futureLetters: prev.futureLetters.filter((l) => l.id !== id),
      }));
      notify('Letter removed (Ctrl+Z to undo).', 'neutral');
    },
    [notify, pushUndo]
  );

  const undo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const prevSnap = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    setCanUndo(undoStackRef.current.length > 0);
    setData(prevSnap);
    notify('Reverted last change.', 'neutral');
  }, [notify]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const setAccentTheme = useCallback((accentTheme: AccentTheme) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, accentTheme },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, []);

  const loadDemo = useCallback(() => {
    undoStackRef.current = [];
    setCanUndo(false);
    setData((prev) => generateDemoData(prev.settings.theme, prev.settings.accentTheme));
    notify('62+ days of rich execution data loaded.', 'emerald');
  }, [notify]);

  const clearAllData = useCallback(async () => {
    undoStackRef.current = [];
    setCanUndo(false);
    await clearPersistedData();
    setData((prev) => createEmptyAppData(prev.settings.theme, prev.settings.accentTheme));
    notify('All data cleared. Clean slate ready.', 'neutral');
  }, [notify]);

  const replaceAllData = useCallback(
    (incoming: AppData) => {
      undoStackRef.current = [];
      setCanUndo(false);
      const { next } = applyMitRollover(incoming, toLocalDateStr());
      setData(next);
      notify('Backup imported successfully.', 'emerald');
    },
    [notify]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      today,
      ready,
      activeTab,
      setActiveTab,
      toasts,
      dismissToast,
      notify,
      addGoal,
      updateGoal,
      deleteGoal,
      addHabit,
      updateHabit,
      deleteHabit,
      toggleArchiveHabit,
      togglePauseHabit,
      recordUrgeSurfed,
      lockMorningPledge,
      setHabitStatus,
      setHabitLogNote,
      clearHabitLog,
      stepHabitValue,
      setHabitValue,
      addTimedHabitMinutes,
      recordTimerSession,
      logRelapse,
      applyStreakFreeze,
      addMIT,
      toggleMIT,
      updateMIT,
      deleteMIT,
      addInboxItem,
      deleteInboxItem,
      promoteInboxToMIT,
      saveShutdown,
      saveWeeklyReview,
      setEnergyMode,
      addFutureLetter,
      deleteFutureLetter,
      undo,
      canUndo,
      updateSettings,
      setAccentTheme,
      toggleTheme,
      loadDemo,
      clearAllData,
      replaceAllData,
    }),
    [
      data,
      today,
      ready,
      activeTab,
      toasts,
      dismissToast,
      notify,
      addGoal,
      updateGoal,
      deleteGoal,
      addHabit,
      updateHabit,
      deleteHabit,
      toggleArchiveHabit,
      togglePauseHabit,
      recordUrgeSurfed,
      lockMorningPledge,
      setHabitStatus,
      setHabitLogNote,
      clearHabitLog,
      stepHabitValue,
      setHabitValue,
      addTimedHabitMinutes,
      recordTimerSession,
      logRelapse,
      applyStreakFreeze,
      addMIT,
      toggleMIT,
      updateMIT,
      deleteMIT,
      addInboxItem,
      deleteInboxItem,
      promoteInboxToMIT,
      saveShutdown,
      saveWeeklyReview,
      setEnergyMode,
      addFutureLetter,
      deleteFutureLetter,
      undo,
      canUndo,
      updateSettings,
      setAccentTheme,
      toggleTheme,
      loadDemo,
      clearAllData,
      replaceAllData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppState must be used inside AppProvider');
  return ctx;
}

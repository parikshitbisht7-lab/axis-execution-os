import type {
  AppData,
  Goal,
  Habit,
  HabitLog,
  MissReason,
  MIT,
  TimeBlockSlot,
} from '../types/models';
import { TIME_BLOCKS } from '../types/models';
import {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  DAY_ORDER_MON_FIRST,
  addDays,
  diffDays,
  getDatesBetween,
  getDayOfWeek,
  getLastNDates,
  getStartOfWeekMonday,
  parseLocalDate,
} from './dates';

export function logKey(habitId: string, dateStr: string): string {
  return `${habitId}__${dateStr}`;
}

export function getHabitLog(
  data: AppData,
  habitId: string,
  dateStr: string
): HabitLog | undefined {
  return data.habitLogs[logKey(habitId, dateStr)];
}

export function isHabitWin(status?: HabitLog['status']): boolean {
  return status === 'full' || status === 'floor';
}

export function isHabitScheduledOn(
  habit: Habit,
  dateStr: string,
  data?: AppData
): boolean {
  if (habit.archived || habit.paused) return false;
  if (dateStr < habit.createdAt) return false;
  if (habit.mode === 'vice') return true;
  if (habit.scheduleType === 'daily') return true;
  if (habit.scheduleType === 'weekdays') {
    return habit.weekdays.includes(getDayOfWeek(dateStr));
  }
  if (data) {
    const mon = getStartOfWeekMonday(dateStr);
    let completed = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i);
      const l = data.habitLogs[logKey(habit.id, d)];
      if (l && isHabitWin(l.status)) completed++;
    }
    const todayLog = data.habitLogs[logKey(habit.id, dateStr)];
    if (todayLog && isHabitWin(todayLog.status)) return true;
    return completed < habit.weeklyTarget;
  }
  return true;
}

export function getWeeklyTargetProgress(
  data: AppData,
  habit: Habit,
  dateStr: string
): { done: number; target: number; quotaMet: boolean } {
  const mon = getStartOfWeekMonday(dateStr);
  let done = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(mon, i);
    const l = data.habitLogs[logKey(habit.id, d)];
    if (l && isHabitWin(l.status)) done++;
  }
  return { done, target: habit.weeklyTarget, quotaMet: done >= habit.weeklyTarget };
}

/**
 * Loop Habit Tracker (iSoron/uhabits) Exponential Smoothing Habit Strength (0..100%)
 * Recent repetitions weigh more than older ones, rewarding consistency toward 66-day automaticity.
 */
export function computeHabitStrength(
  data: AppData,
  habit: Habit,
  todayStr: string
): number {
  const start = habit.createdAt <= todayStr ? habit.createdAt : todayStr;
  const dates = getDatesBetween(start, todayStr);
  if (dates.length === 0) return 0;

  if (habit.mode === 'vice') {
    const mult = Math.pow(0.5, 1 / 13);
    let score = 0;
    for (const d of dates) {
      const l = data.habitLogs[logKey(habit.id, d)];
      if (l?.status === 'relapse') {
        score = score * 0.45; // Relapse cuts strength sharply without erasing all prior neuro-rewiring
      } else {
        score = score * mult + (1 - mult) * 1.0;
      }
    }
    return Math.round(score * 100);
  }

  const freq =
    habit.scheduleType === 'weekly_target'
      ? Math.max(1, habit.weeklyTarget) / 7
      : habit.scheduleType === 'weekdays'
      ? Math.max(1, habit.weekdays.length) / 7
      : 1;
  const mult = Math.pow(0.5, Math.sqrt(freq) / 13);

  let score = 0;
  for (const d of dates) {
    const l = data.habitLogs[logKey(habit.id, d)];
    if (l?.status === 'freeze') continue; // Freeze preserves momentum historically
    if (d === todayStr && (!l || habit.paused)) continue; // Don't decay while paused or before check-in
    if (l?.status === 'full') {
      score = score * mult + (1 - mult) * 1.0;
    } else if (l?.status === 'floor') {
      score = score * mult + (1 - mult) * 0.65;
    } else {
      const sched =
        habit.scheduleType === 'daily'
          ? true
          : habit.scheduleType === 'weekdays'
          ? habit.weekdays.includes(getDayOfWeek(d))
          : true;
      if (sched) {
        score = score * mult;
      }
    }
  }
  return Math.round(Math.min(1, Math.max(0, score)) * 100);
}

export interface StrengthPoint {
  date: string;
  strength: number; // 0-100
}

export function computeStrengthSeries(
  data: AppData,
  habitId: string, // 'all' or habit.id
  days: number,
  todayStr: string
): StrengthPoint[] {
  const activeHabits = data.habits.filter((h) => !h.archived);
  const targets =
    habitId === 'all'
      ? activeHabits
      : activeHabits.filter((h) => h.id === habitId);

  if (targets.length === 0) return [];
  const dates = getLastNDates(days, todayStr);

  // Track rolling exponential score forward for each target from earliest createdAt
  const earliest = targets.reduce(
    (min, h) => (h.createdAt < min ? h.createdAt : min),
    dates[0]
  );
  const allDates = getDatesBetween(earliest <= todayStr ? earliest : todayStr, todayStr);
  const state = new Map<string, { score: number; mult: number; habit: Habit }>();
  for (const h of targets) {
    const freq =
      h.mode === 'vice'
        ? 1
        : h.scheduleType === 'weekly_target'
        ? Math.max(1, h.weeklyTarget) / 7
        : h.scheduleType === 'weekdays'
        ? Math.max(1, h.weekdays.length) / 7
        : 1;
    state.set(h.id, { score: 0, mult: Math.pow(0.5, Math.sqrt(freq) / 13), habit: h });
  }

  const windowSet = new Set(dates);
  const series: StrengthPoint[] = [];

  for (const d of allDates) {
    let sum = 0;
    let count = 0;
    for (const entry of state.values()) {
      const { habit, mult } = entry;
      if (d < habit.createdAt) continue;
      count++;
      const l = data.habitLogs[logKey(habit.id, d)];
      if (habit.mode === 'vice') {
        if (l?.status === 'relapse') entry.score *= 0.45;
        else entry.score = entry.score * mult + (1 - mult);
      } else if (l?.status !== 'freeze') {
        if (d === todayStr && (!l || habit.paused)) {
          // keep current until logged or resumed
        } else if (l?.status === 'full') {
          entry.score = entry.score * mult + (1 - mult);
        } else if (l?.status === 'floor') {
          entry.score = entry.score * mult + (1 - mult) * 0.65;
        } else {
          const sched =
            habit.scheduleType === 'daily'
              ? true
              : habit.scheduleType === 'weekdays'
              ? habit.weekdays.includes(getDayOfWeek(d))
              : true;
          if (sched) entry.score *= mult;
        }
      }
      sum += entry.score;
    }
    if (windowSet.has(d)) {
      series.push({
        date: d,
        strength: count > 0 ? Math.round((sum / count) * 100) : 0,
      });
    }
  }

  return series;
}

export interface HabitStreakStats {
  currentStreak: number;
  bestStreak: number;
  habitStrength: number; // Loop exponential smoothing 0-100
  identityVotes: number; // Lifetime Atoms-style votes (full + floor)
  availableFreezes: number; // strictly 0 or 1
  daysTowardFreeze: number; // 0..14
  freezesUsed: number;
  neverMissTwice: boolean;
  previousScheduledDate: string | null;
  totalFull: number;
  totalFloor: number;
  totalMissed: number;
  totalLoggedValue: number;
}

export function computeHabitStats(
  data: AppData,
  habit: Habit,
  todayStr: string
): HabitStreakStats {
  const start = habit.createdAt <= todayStr ? habit.createdAt : todayStr;
  const dates = getDatesBetween(start, todayStr);
  const habitStrength = computeHabitStrength(data, habit, todayStr);

  if (habit.mode === 'vice') {
    let totalRelapses = 0;
    let bestClean = 0;
    let run = 0;
    for (const d of dates) {
      const l = data.habitLogs[logKey(habit.id, d)];
      if (l?.status === 'relapse') {
        totalRelapses += l.relapses?.length ? l.relapses.length : 1;
        run = 0;
      } else {
        run++;
        if (run > bestClean) bestClean = run;
      }
    }
    const cleanDays = Math.max(0, dates.length - totalRelapses);
    return {
      currentStreak: run,
      bestStreak: bestClean,
      habitStrength,
      identityVotes: cleanDays + (habit.urgesSurfed ?? 0),
      availableFreezes: 0,
      daysTowardFreeze: 0,
      freezesUsed: 0,
      neverMissTwice: false,
      previousScheduledDate: null,
      totalFull: cleanDays,
      totalFloor: 0,
      totalMissed: totalRelapses,
      totalLoggedValue: totalRelapses,
    };
  }

  let currentStreak = 0;
  let bestStreak = 0;
  let streakSinceFreeze = 0;
  let availableFreezes = 0;
  let freezesUsed = 0;
  let totalFull = 0;
  let totalFloor = 0;
  let totalMissed = 0;
  let totalLoggedValue = 0;

  if (habit.scheduleType === 'weekly_target') {
    const weekStart = getStartOfWeekMonday(start);
    const currentWeekStart = getStartOfWeekMonday(todayStr);

    for (const d of dates) {
      const l = data.habitLogs[logKey(habit.id, d)];
      if (l?.status === 'full') {
        totalFull++;
        totalLoggedValue += l.value || habit.target;
      } else if (l?.status === 'floor') {
        totalFloor++;
        totalLoggedValue += l.value || 0;
      } else if (l?.status === 'missed') {
        totalMissed++;
      } else if (l?.status === 'freeze') {
        freezesUsed++;
      }
    }

    let dayRun = 0;
    let w = weekStart;
    let guard = 0;
    while (w <= currentWeekStart && guard < 200) {
      let winsThisWeek = 0;
      let frozenThisWeek = false;
      for (let i = 0; i < 7; i++) {
        const d = addDays(w, i);
        if (d < start || d > todayStr) continue;
        const l = data.habitLogs[logKey(habit.id, d)];
        if (l && isHabitWin(l.status)) winsThisWeek++;
        if (l?.status === 'freeze') frozenThisWeek = true;
      }
      if (winsThisWeek >= habit.weeklyTarget) {
        dayRun += winsThisWeek;
        streakSinceFreeze += winsThisWeek;
        if (streakSinceFreeze >= 14 && availableFreezes < 1) {
          availableFreezes = 1;
        }
        if (dayRun > bestStreak) bestStreak = dayRun;
      } else if (w < currentWeekStart && !habit.paused) {
        if (frozenThisWeek) {
          availableFreezes = 0;
          streakSinceFreeze = 0;
        } else {
          dayRun = 0;
          streakSinceFreeze = 0;
        }
      } else {
        dayRun += winsThisWeek;
        if (dayRun > bestStreak) bestStreak = dayRun;
      }
      w = addDays(w, 7);
      guard++;
    }
    currentStreak = dayRun;
    return {
      currentStreak,
      bestStreak,
      habitStrength,
      identityVotes: totalFull + totalFloor,
      availableFreezes,
      daysTowardFreeze: availableFreezes >= 1 ? 14 : Math.min(13, streakSinceFreeze),
      freezesUsed,
      neverMissTwice: false,
      previousScheduledDate: null,
      totalFull,
      totalFloor,
      totalMissed,
      totalLoggedValue,
    };
  }

  let previousScheduledDate: string | null = null;
  let previousScheduledMissed = false;

  for (const d of dates) {
    const scheduled =
      habit.scheduleType === 'daily'
        ? true
        : habit.weekdays.includes(getDayOfWeek(d));
    const l = data.habitLogs[logKey(habit.id, d)];
    const isToday = d === todayStr;

    if (!scheduled && !l) continue;

    if (l?.status === 'full') {
      totalFull++;
      totalLoggedValue += l.value || habit.target;
      currentStreak++;
      streakSinceFreeze++;
      if (streakSinceFreeze >= 14 && availableFreezes < 1) {
        availableFreezes = 1;
      }
      if (currentStreak > bestStreak) bestStreak = currentStreak;
    } else if (l?.status === 'floor') {
      totalFloor++;
      totalLoggedValue += l.value || 0;
      currentStreak++;
      streakSinceFreeze++;
      if (streakSinceFreeze >= 14 && availableFreezes < 1) {
        availableFreezes = 1;
      }
      if (currentStreak > bestStreak) bestStreak = currentStreak;
    } else if (l?.status === 'freeze') {
      freezesUsed++;
      availableFreezes = 0;
      streakSinceFreeze = 0;
    } else if (l?.status === 'missed') {
      totalMissed++;
      currentStreak = 0;
      streakSinceFreeze = 0;
      availableFreezes = 0;
    } else if (!isToday && scheduled && !habit.paused) {
      currentStreak = 0;
      streakSinceFreeze = 0;
      availableFreezes = 0;
    }

    if (!isToday && scheduled) {
      previousScheduledDate = d;
      previousScheduledMissed = !l || l.status === 'missed';
    }
  }

  const todayLog = data.habitLogs[logKey(habit.id, todayStr)];
  const scheduledToday = isHabitScheduledOn(habit, todayStr);
  const neverMissTwice =
    !habit.paused &&
    scheduledToday &&
    previousScheduledMissed &&
    !(todayLog && (isHabitWin(todayLog.status) || todayLog.status === 'freeze'));

  return {
    currentStreak,
    bestStreak,
    habitStrength,
    identityVotes: totalFull + totalFloor,
    availableFreezes,
    daysTowardFreeze: availableFreezes >= 1 ? 14 : Math.min(13, streakSinceFreeze),
    freezesUsed,
    neverMissTwice,
    previousScheduledDate,
    totalFull,
    totalFloor,
    totalMissed,
    totalLoggedValue,
  };
}

export function getViceCleanMs(
  data: AppData,
  habit: Habit,
  nowMs: number = Date.now()
): {
  cleanMs: number;
  lastRelapseAt: number | null;
  lastTrigger: string | null;
  totalRelapses: number;
  minutesSaved: number;
  moneySaved: number;
} {
  let latestRelapse: number | null = null;
  let lastTrigger: string | null = null;
  let totalRelapses = 0;

  for (const log of Object.values(data.habitLogs)) {
    if (log.habitId !== habit.id || log.status !== 'relapse') continue;
    if (log.relapses && log.relapses.length > 0) {
      totalRelapses += log.relapses.length;
      for (const r of log.relapses) {
        if (latestRelapse === null || r.at > latestRelapse) {
          latestRelapse = r.at;
          lastTrigger = r.trigger;
        }
      }
    } else {
      totalRelapses++;
      const ts = log.relapseAt ?? parseLocalDate(log.date).getTime();
      if (latestRelapse === null || ts > latestRelapse) {
        latestRelapse = ts;
        lastTrigger = log.relapseTrigger ?? 'Unspecified';
      }
    }
  }

  const baseline = latestRelapse ?? habit.viceStartAt ?? parseLocalDate(habit.createdAt).getTime();
  const cleanMs = Math.max(0, nowMs - baseline);
  const cleanDaysFloat = cleanMs / 86_400_000;
  return {
    cleanMs,
    lastRelapseAt: latestRelapse,
    lastTrigger,
    totalRelapses,
    minutesSaved: Math.round(cleanDaysFloat * (habit.savedMinutesPerDay ?? 0)),
    moneySaved: Math.round(cleanDaysFloat * (habit.savedCostPerDay ?? 0)),
  };
}

export interface DailyScoreBreakdown {
  date: string;
  score: number;
  habitsDue: number;
  habitsFull: number;
  habitsFloor: number;
  habitsMissed: number;
  habitsFrozen: number;
  vicesActive: number;
  vicesClean: number;
  vicesRelapsed: number;
  mitsTotal: number;
  mitsDone: number;
  earned: number;
  possible: number;
}

export function computeDailyScore(data: AppData, dateStr: string): DailyScoreBreakdown {
  const activeHabits = data.habits.filter((h) => !h.archived && !h.paused && h.createdAt <= dateStr);
  const buildHabits = activeHabits.filter(
    (h) => h.mode === 'build' && isHabitScheduledOn(h, dateStr, data)
  );
  const vices = activeHabits.filter((h) => h.mode === 'vice');
  const mits = data.mits.filter((m) => m.date === dateStr);

  let habitsFull = 0;
  let habitsFloor = 0;
  let habitsMissed = 0;
  let habitsFrozen = 0;
  let earned = 0;
  let possible = 0;

  for (const h of buildHabits) {
    const l = data.habitLogs[logKey(h.id, dateStr)];
    if (l?.status === 'freeze') {
      habitsFrozen++;
      continue;
    }
    possible += 1;
    if (l?.status === 'full') {
      habitsFull++;
      earned += 1;
    } else if (l?.status === 'floor') {
      habitsFloor++;
      earned += 0.6;
    } else if (l?.status === 'missed') {
      habitsMissed++;
    }
  }

  let vicesClean = 0;
  let vicesRelapsed = 0;
  for (const v of vices) {
    possible += 1;
    const l = data.habitLogs[logKey(v.id, dateStr)];
    if (l?.status === 'relapse') {
      vicesRelapsed++;
    } else {
      vicesClean++;
      earned += 1;
    }
  }

  const mitsDone = mits.filter((m) => m.completed).length;
  possible += mits.length;
  earned += mitsDone;

  const score = possible > 0 ? Math.round((earned / possible) * 100) : 0;

  return {
    date: dateStr,
    score,
    habitsDue: buildHabits.length,
    habitsFull,
    habitsFloor,
    habitsMissed,
    habitsFrozen,
    vicesActive: vices.length,
    vicesClean,
    vicesRelapsed,
    mitsTotal: mits.length,
    mitsDone,
    earned,
    possible,
  };
}

export function getDelayedDays(mit: MIT, todayStr: string): number {
  if (mit.completed) return 0;
  const d = diffDays(todayStr, mit.originalDate);
  return d > 0 ? d : 0;
}

export interface GoalProgress {
  goal: Goal;
  linkedHabitsCount: number;
  linkedMitsCount: number;
  linkedMitsDone: number;
  fullWins: number;
  floorWins: number;
  expectedActions: number;
  executionRate: number;
  daysElapsed: number;
  daysRemaining: number;
  windowPercent: number;
}

export function computeGoalProgress(
  data: AppData,
  goal: Goal,
  todayStr: string
): GoalProgress {
  const linkedHabits = data.habits.filter((h) => !h.archived && h.goalId === goal.id);
  const linkedMits = data.mits.filter(
    (m) => m.goalId === goal.id && m.date >= goal.startDate && m.date <= goal.endDate
  );

  const windowEnd = todayStr < goal.endDate ? todayStr : goal.endDate;
  const evalDates = goal.startDate <= windowEnd ? getDatesBetween(goal.startDate, windowEnd) : [];

  let fullWins = 0;
  let floorWins = 0;
  let earned = 0;
  let expected = 0;

  for (const h of linkedHabits) {
    if (h.paused) continue;
    if (h.mode === 'vice') {
      for (const d of evalDates) {
        if (d < h.createdAt) continue;
        expected += 1;
        const l = data.habitLogs[logKey(h.id, d)];
        if (l?.status !== 'relapse') {
          fullWins++;
          earned += 1;
        }
      }
      continue;
    }

    if (h.scheduleType === 'weekly_target') {
      const weeks = Math.max(1, Math.ceil(evalDates.length / 7));
      expected += Math.min(weeks * h.weeklyTarget, evalDates.length);
      for (const d of evalDates) {
        if (d < h.createdAt) continue;
        const l = data.habitLogs[logKey(h.id, d)];
        if (l?.status === 'full') {
          fullWins++;
          earned += 1;
        } else if (l?.status === 'floor') {
          floorWins++;
          earned += 0.6;
        }
      }
      continue;
    }

    for (const d of evalDates) {
      if (d < h.createdAt) continue;
      if (!isHabitScheduledOn(h, d)) continue;
      const l = data.habitLogs[logKey(h.id, d)];
      if (l?.status === 'freeze') continue;
      expected += 1;
      if (l?.status === 'full') {
        fullWins++;
        earned += 1;
      } else if (l?.status === 'floor') {
        floorWins++;
        earned += 0.6;
      }
    }
  }

  const linkedMitsDone = linkedMits.filter((m) => m.completed).length;
  expected += linkedMits.length;
  earned += linkedMitsDone;

  const executionRate =
    expected > 0 ? Math.min(100, Math.round((earned / expected) * 100)) : 0;

  const daysElapsed = Math.max(0, Math.min(goal.targetDays, diffDays(todayStr, goal.startDate) + 1));
  const daysRemaining = Math.max(0, diffDays(goal.endDate, todayStr));
  const windowPercent = Math.round((daysElapsed / Math.max(1, goal.targetDays)) * 100);

  return {
    goal,
    linkedHabitsCount: linkedHabits.length,
    linkedMitsCount: linkedMits.length,
    linkedMitsDone,
    fullWins,
    floorWins,
    expectedActions: expected,
    executionRate,
    daysElapsed,
    daysRemaining,
    windowPercent,
  };
}

export function computeRollingConsistency(
  data: AppData,
  days: number,
  todayStr: string
): number {
  const dates = getLastNDates(days, todayStr);
  let totalEarned = 0;
  let totalPossible = 0;
  for (const d of dates) {
    const b = computeDailyScore(data, d);
    if (b.possible > 0) {
      totalEarned += b.earned;
      totalPossible += b.possible;
    }
  }
  return totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0;
}

export interface WeekdayStat {
  dow: number;
  shortLabel: string;
  fullLabel: string;
  rate: number;
  sampleDays: number;
}

export function computeWeekdayRates(
  data: AppData,
  todayStr: string,
  daysWindow = 90
): { stats: WeekdayStat[]; weakest: WeekdayStat | null } {
  const dates = getLastNDates(daysWindow, todayStr);
  const buckets = new Map<number, { earned: number; possible: number; days: number }>();
  for (let i = 0; i < 7; i++) {
    buckets.set(i, { earned: 0, possible: 0, days: 0 });
  }

  for (const d of dates) {
    const b = computeDailyScore(data, d);
    if (b.possible === 0) continue;
    if (d === todayStr && b.earned === 0 && b.habitsMissed === 0 && b.vicesRelapsed === 0) {
      continue;
    }
    const dow = getDayOfWeek(d);
    const entry = buckets.get(dow)!;
    entry.earned += b.earned;
    entry.possible += b.possible;
    entry.days += 1;
  }

  const stats: WeekdayStat[] = DAY_ORDER_MON_FIRST.map((dow) => {
    const entry = buckets.get(dow)!;
    return {
      dow,
      shortLabel: DAY_NAMES_SHORT[dow],
      fullLabel: DAY_NAMES_FULL[dow],
      rate: entry.possible > 0 ? Math.round((entry.earned / entry.possible) * 100) : 0,
      sampleDays: entry.days,
    };
  });

  const activeStats = stats.filter((s) => s.sampleDays > 0);
  const weakest =
    activeStats.length > 0
      ? activeStats.reduce((min, cur) => (cur.rate < min.rate ? cur : min))
      : null;

  return { stats, weakest };
}

export interface TimeBlockRate {
  slot: TimeBlockSlot;
  label: string;
  color: string;
  rate: number;
  completed: number;
  total: number;
}

export function computeTimeBlockRates(
  data: AppData,
  todayStr: string,
  daysWindow = 90
): TimeBlockRate[] {
  const dates = getLastNDates(daysWindow, todayStr);
  const buckets = new Map<TimeBlockSlot, { earned: number; total: number }>();
  for (const tb of TIME_BLOCKS) buckets.set(tb.id, { earned: 0, total: 0 });

  for (const h of data.habits) {
    if (h.archived || h.paused || h.mode !== 'build' || !h.timeBlock) continue;
    const b = buckets.get(h.timeBlock)!;
    for (const d of dates) {
      if (d < h.createdAt) continue;
      if (h.scheduleType === 'weekdays' && !h.weekdays.includes(getDayOfWeek(d))) continue;
      const l = data.habitLogs[logKey(h.id, d)];
      if (l?.status === 'freeze') continue;
      if (d === todayStr && !l) continue;
      b.total += 1;
      if (l?.status === 'full') b.earned += 1;
      else if (l?.status === 'floor') b.earned += 0.6;
    }
  }

  for (const m of data.mits) {
    if (!m.timeBlock) continue;
    if (m.date < dates[0] || m.date > todayStr) continue;
    const b = buckets.get(m.timeBlock)!;
    b.total += 1;
    if (m.completed) b.earned += 1;
  }

  return TIME_BLOCKS.map((tb) => {
    const b = buckets.get(tb.id)!;
    return {
      slot: tb.id,
      label: tb.label,
      color: tb.color,
      completed: Math.round(b.earned),
      total: b.total,
      rate: b.total > 0 ? Math.round((b.earned / b.total) * 100) : 0,
    };
  });
}

export interface ExcuseStat {
  reason: string;
  count: number;
  percent: number;
  kind: 'miss' | 'trigger';
}

export function computeExcuseBreakdown(
  data: AppData,
  todayStr: string,
  daysWindow = 90
): ExcuseStat[] {
  const start = addDays(todayStr, -(daysWindow - 1));
  const counts = new Map<string, { count: number; kind: 'miss' | 'trigger' }>();

  for (const log of Object.values(data.habitLogs)) {
    if (log.date < start || log.date > todayStr) continue;
    if (log.status === 'missed' && log.missReason) {
      const prev = counts.get(log.missReason) ?? { count: 0, kind: 'miss' as const };
      prev.count += 1;
      counts.set(log.missReason, prev);
    } else if (log.status === 'relapse') {
      if (log.relapses && log.relapses.length > 0) {
        for (const r of log.relapses) {
          const key = r.trigger || 'Unspecified';
          const prev = counts.get(key) ?? { count: 0, kind: 'trigger' as const };
          prev.count += 1;
          counts.set(key, prev);
        }
      } else if (log.relapseTrigger) {
        const key = log.relapseTrigger;
        const prev = counts.get(key) ?? { count: 0, kind: 'trigger' as const };
        prev.count += 1;
        counts.set(key, prev);
      }
    }
  }

  const total = Array.from(counts.values()).reduce((sum, v) => sum + v.count, 0);
  return Array.from(counts.entries())
    .map(([reason, info]) => ({
      reason,
      count: info.count,
      percent: total > 0 ? Math.round((info.count / total) * 100) : 0,
      kind: info.kind,
    }))
    .sort((a, b) => b.count - a.count);
}

export interface WeekSummary {
  weekKey: string;
  avgScore: number;
  fullWins: number;
  floorWins: number;
  misses: number;
  mitsDone: number;
  mitsTotal: number;
  relapses: number;
  focusMinutes: number;
  topExcuse: { reason: string; count: number } | null;
  strongestHabit: { habit: Habit; rate: number } | null;
  weakestHabit: { habit: Habit; rate: number } | null;
  daysActive: number;
}

export function computeWeekSummary(
  data: AppData,
  weekStartMon: string,
  todayStr: string
): WeekSummary {
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(weekStartMon, i)).filter(
    (d) => d <= todayStr
  );

  let earnedTotal = 0;
  let possibleTotal = 0;
  let fullWins = 0;
  let floorWins = 0;
  let misses = 0;
  let relapses = 0;
  let mitsDone = 0;
  let mitsTotal = 0;
  let daysActive = 0;

  const excuseCounts = new Map<string, number>();

  for (const d of weekDates) {
    const b = computeDailyScore(data, d);
    if (b.possible > 0) {
      earnedTotal += b.earned;
      possibleTotal += b.possible;
      daysActive++;
    }
    fullWins += b.habitsFull;
    floorWins += b.habitsFloor;
    misses += b.habitsMissed;
    relapses += b.vicesRelapsed;
    mitsDone += b.mitsDone;
    mitsTotal += b.mitsTotal;

    for (const h of data.habits) {
      if (h.archived || h.paused) continue;
      const l = data.habitLogs[logKey(h.id, d)];
      if (l?.status === 'missed' && l.missReason) {
        excuseCounts.set(l.missReason, (excuseCounts.get(l.missReason) ?? 0) + 1);
      } else if (l?.status === 'relapse' && l.relapseTrigger) {
        excuseCounts.set(l.relapseTrigger, (excuseCounts.get(l.relapseTrigger) ?? 0) + 1);
      }
    }
  }

  let focusMinutes = 0;
  const weekEnd = addDays(weekStartMon, 6);
  for (const s of data.timerSessions) {
    if (s.date >= weekStartMon && s.date <= weekEnd) {
      focusMinutes += Math.round(s.durationSeconds / 60);
    }
  }
  if (focusMinutes === 0) {
    for (const h of data.habits) {
      if (h.archived || h.type !== 'timed') continue;
      for (const d of weekDates) {
        const l = data.habitLogs[logKey(h.id, d)];
        if (l?.value) focusMinutes += l.value;
      }
    }
  }

  const habitRates: { habit: Habit; rate: number }[] = [];
  for (const h of data.habits) {
    if (h.archived || h.paused || h.mode !== 'build') continue;
    let hEarned = 0;
    let hPossible = 0;
    for (const d of weekDates) {
      if (d < h.createdAt) continue;
      if (h.scheduleType === 'weekdays' && !h.weekdays.includes(getDayOfWeek(d))) continue;
      const l = data.habitLogs[logKey(h.id, d)];
      if (l?.status === 'freeze') continue;
      hPossible += 1;
      if (l?.status === 'full') hEarned += 1;
      else if (l?.status === 'floor') hEarned += 0.6;
    }
    if (h.scheduleType === 'weekly_target') {
      const done = weekDates.filter((d) => isHabitWin(data.habitLogs[logKey(h.id, d)]?.status)).length;
      const rate = Math.min(100, Math.round((done / Math.max(1, h.weeklyTarget)) * 100));
      habitRates.push({ habit: h, rate });
    } else if (hPossible > 0) {
      habitRates.push({ habit: h, rate: Math.round((hEarned / hPossible) * 100) });
    }
  }

  habitRates.sort((a, b) => b.rate - a.rate);
  const strongestHabit = habitRates.length > 0 ? habitRates[0] : null;
  const weakestHabit =
    habitRates.length > 1 ? habitRates[habitRates.length - 1] : habitRates[0] ?? null;

  let topExcuse: { reason: string; count: number } | null = null;
  for (const [reason, count] of excuseCounts.entries()) {
    if (!topExcuse || count > topExcuse.count) {
      topExcuse = { reason, count };
    }
  }

  return {
    weekKey: weekStartMon,
    avgScore: possibleTotal > 0 ? Math.round((earnedTotal / possibleTotal) * 100) : 0,
    fullWins,
    floorWins,
    misses,
    mitsDone,
    mitsTotal,
    relapses,
    focusMinutes,
    topExcuse,
    strongestHabit,
    weakestHabit,
    daysActive,
  };
}

export function computeGlobalAggregates(data: AppData, todayStr: string): {
  totalRepsAndUnits: number;
  totalFocusedHours: number;
  bestStreakOverall: number;
  longestCurrentStreak: number;
  avgHabitStrength: number;
  totalIdentityVotes: number;
  totalUrgesSurfed: number;
  totalMinutesReclaimed: number;
  totalMoneyReclaimed: number;
  untaggedMissCount: number;
  totalWins: number;
} {
  let totalRepsAndUnits = 0;
  let totalFocusedMinutes = 0;
  let totalWins = 0;

  const habitMap = new Map(data.habits.map((h) => [h.id, h]));

  for (const log of Object.values(data.habitLogs)) {
    const h = habitMap.get(log.habitId);
    if (!h) continue;
    if (isHabitWin(log.status)) {
      totalWins++;
      if (h.type === 'timed') {
        totalFocusedMinutes += log.value || h.target;
      } else {
        totalRepsAndUnits += log.value || 1;
      }
    }
  }

  const sessionMins = Math.round(
    data.timerSessions.reduce((sum, s) => sum + s.durationSeconds, 0) / 60
  );
  const totalFocusedHours = Number((Math.max(totalFocusedMinutes, sessionMins) / 60).toFixed(1));

  let bestStreakOverall = 0;
  let longestCurrentStreak = 0;
  let strengthSum = 0;
  let strengthCount = 0;
  let totalIdentityVotes = 0;
  let totalUrgesSurfed = 0;
  let totalMinutesReclaimed = 0;
  let totalMoneyReclaimed = 0;

  const now = Date.now();
  for (const h of data.habits) {
    if (h.archived) continue;
    const stats = computeHabitStats(data, h, todayStr);
    if (stats.bestStreak > bestStreakOverall) bestStreakOverall = stats.bestStreak;
    if (stats.currentStreak > longestCurrentStreak) longestCurrentStreak = stats.currentStreak;
    strengthSum += stats.habitStrength;
    strengthCount++;
    totalIdentityVotes += stats.identityVotes;
    if (h.mode === 'vice') {
      totalUrgesSurfed += h.urgesSurfed ?? 0;
      const vs = getViceCleanMs(data, h, now);
      totalMinutesReclaimed += vs.minutesSaved;
      totalMoneyReclaimed += vs.moneySaved;
    }
  }

  const untaggedMissCount = Object.values(data.habitLogs).filter(
    (l) => l.status === 'missed' && !l.missReason
  ).length;

  return {
    totalRepsAndUnits,
    totalFocusedHours,
    bestStreakOverall,
    longestCurrentStreak,
    avgHabitStrength: strengthCount > 0 ? Math.round(strengthSum / strengthCount) : 0,
    totalIdentityVotes,
    totalUrgesSurfed,
    totalMinutesReclaimed,
    totalMoneyReclaimed,
    untaggedMissCount,
    totalWins,
  };
}

export function formatMissReasonLabel(reason?: MissReason): string {
  return reason ?? 'Untagged';
}

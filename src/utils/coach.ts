import {
  getCurrentTimeBlock,
  type AppData,
  type Habit,
  type MIT,
  type TimeBlockSlot,
} from '../types/models';
import { addDays, formatReadableDate, getDayOfWeek } from './dates';
import {
  computeExcuseBreakdown,
  computeHabitStats,
  computeRollingConsistency,
  computeTimeBlockRates,
  computeWeekdayRates,
  getDelayedDays,
  getHabitLog,
  isHabitScheduledOn,
  isHabitWin,
  logKey,
} from './engine';

export interface CoachInsight {
  id: string;
  horizon: 'past' | 'present' | 'future';
  tone: 'emerald' | 'amber' | 'danger' | 'sky';
  title: string;
  detail: string;
  actionLabel?: string;
}

export interface NextBestAction {
  kind: 'nmt' | 'delayed_mit' | 'active_habit' | 'mit' | 'habit' | 'done';
  label: string;
  reason: string;
  habit?: Habit;
  mit?: MIT;
}

export const STREAK_MILESTONES = [7, 14, 21, 30, 66, 90, 100, 180, 365] as const;

export function getNextMilestone(currentDays: number): {
  target: number;
  remaining: number;
  progressPct: number;
} {
  const next = STREAK_MILESTONES.find((m) => m > currentDays) ?? Math.ceil((currentDays + 1) / 100) * 100;
  const prev = [...STREAK_MILESTONES].reverse().find((m) => m <= currentDays) ?? 0;
  const span = Math.max(1, next - prev);
  return {
    target: next,
    remaining: Math.max(0, next - currentDays),
    progressPct: Math.min(100, Math.round(((currentDays - prev) / span) * 100)),
  };
}

/**
 * Projects the calendar date a habit will reach 75% Loop Automaticity Strength
 * assuming the user maintains their recent 30-day win rate (minimum 60% optimistic check if new).
 */
export function projectAutomaticityDate(
  data: AppData,
  habit: Habit,
  todayStr: string
): { reached: boolean; daysAway: number; targetDate: string; assumedRatePct: number } {
  const stats = computeHabitStats(data, habit, todayStr);
  if (stats.habitStrength >= 75) {
    return {
      reached: true,
      daysAway: 0,
      targetDate: todayStr,
      assumedRatePct: stats.habitStrength,
    };
  }

  // Estimate recent completion probability over last 30 days
  let wins = 0;
  let total = 0;
  for (let i = 1; i <= 30; i++) {
    const d = addDays(todayStr, -i);
    if (d < habit.createdAt) break;
    if (habit.mode === 'vice') {
      total++;
      if (data.habitLogs[logKey(habit.id, d)]?.status !== 'relapse') wins++;
    } else if (isHabitScheduledOn(habit, d)) {
      total++;
      const l = data.habitLogs[logKey(habit.id, d)];
      if (l?.status === 'full') wins += 1;
      else if (l?.status === 'floor') wins += 0.65;
    }
  }
  const rate = total >= 5 ? Math.max(0.55, wins / total) : 0.85;
  const freq =
    habit.mode === 'vice'
      ? 1
      : habit.scheduleType === 'weekly_target'
      ? Math.max(1, habit.weeklyTarget) / 7
      : habit.scheduleType === 'weekdays'
      ? Math.max(1, habit.weekdays.length) / 7
      : 1;
  const mult = Math.pow(0.5, Math.sqrt(freq) / 13);

  let sim = stats.habitStrength / 100;
  let days = 0;
  while (sim < 0.75 && days < 365) {
    sim = sim * mult + (1 - mult) * rate;
    days++;
  }
  return {
    reached: sim >= 0.75 && days === 0,
    daysAway: days,
    targetDate: addDays(todayStr, days),
    assumedRatePct: Math.round(rate * 100),
  };
}

/**
 * Computes the single highest-leverage NEXT BEST ACTION for RIGHT NOW
 * to eliminate decision fatigue on Today.
 */
export function computeNextBestAction(data: AppData, todayStr: string): NextBestAction {
  const activeHabits = data.habits.filter(
    (h) => !h.archived && !h.paused && h.mode === 'build' && isHabitScheduledOn(h, todayStr, data)
  );
  const unlogged = activeHabits.filter((h) => {
    const l = getHabitLog(data, h.id, todayStr);
    return !l || (!isHabitWin(l.status) && l.status !== 'freeze');
  });

  // 1. Never Miss Twice priority
  const nmt = unlogged.find((h) => computeHabitStats(data, h, todayStr).neverMissTwice);
  if (nmt) {
    return {
      kind: 'nmt',
      label: nmt.title,
      reason: 'Missed last scheduled day — protect the chain right now.',
      habit: nmt,
    };
  }

  // 2. Delayed MIT priority
  const todayMits = data.mits.filter((m) => m.date === todayStr && !m.completed);
  const delayedMit = todayMits
    .map((m) => ({ mit: m, delay: getDelayedDays(m, todayStr) }))
    .filter((x) => x.delay > 0)
    .sort((a, b) => b.delay - a.delay)[0];
  if (delayedMit) {
    return {
      kind: 'delayed_mit',
      label: delayedMit.mit.title,
      reason: `Delayed ${delayedMit.delay} day${delayedMit.delay > 1 ? 's' : ''} — kill procrastination first.`,
      mit: delayedMit.mit,
    };
  }

  // 3. Habit matching current live clock time block
  const currentBlock: TimeBlockSlot = getCurrentTimeBlock();
  const blockHabit = unlogged.find((h) => h.timeBlock === currentBlock);
  if (blockHabit) {
    return {
      kind: 'active_habit',
      label: blockHabit.title,
      reason: `Fits your active ${currentBlock.replace('_', ' ')} block.`,
      habit: blockHabit,
    };
  }

  // 4. First incomplete MIT
  if (todayMits[0]) {
    return {
      kind: 'mit',
      label: todayMits[0].title,
      reason: 'Non-negotiable MIT remaining for today.',
      mit: todayMits[0],
    };
  }

  // 5. Any remaining unlogged habit
  if (unlogged[0]) {
    return {
      kind: 'habit',
      label: unlogged[0].title,
      reason: `Next scheduled action (${unlogged.length} remaining).`,
      habit: unlogged[0],
    };
  }

  return {
    kind: 'done',
    label: 'All daily commitments cleared',
    reason: 'Close the loop cleanly with Night Shutdown or lock tomorrow’s Top 3 MITs.',
  };
}

/**
 * Deterministic Coach Diagnostics across PAST, PRESENT, and FUTURE.
 * Zero fake AI copy — every statement is backed by real local history.
 */
export function generateCoachInsights(data: AppData, todayStr: string): CoachInsight[] {
  const insights: CoachInsight[] = [];
  const activeHabits = data.habits.filter((h) => !h.archived);

  if (activeHabits.length === 0) {
    return [
      {
        id: 'empty',
        horizon: 'present',
        tone: 'sky',
        title: 'Build your baseline',
        detail: 'Add 1–3 core habits or load the 62-day demo to unlock automated pattern diagnosis and future projections.',
      },
    ];
  }

  // PAST: Weakest Day Diagnosis
  const weekdays = computeWeekdayRates(data, todayStr, 90);
  if (weekdays.weakest && weekdays.stats.some((s) => s.sampleDays >= 2)) {
    const best = weekdays.stats
      .filter((s) => s.sampleDays > 0)
      .reduce((m, c) => (c.rate > m.rate ? c : m));
    if (best.rate - weekdays.weakest.rate >= 12) {
      insights.push({
        id: 'past-weak-day',
        horizon: 'past',
        tone: 'danger',
        title: `${weekdays.weakest.fullLabel} leak ${best.rate - weekdays.weakest.rate}% output`,
        detail: `Your best days average ${best.rate}% (${best.fullLabel}) while ${weekdays.weakest.fullLabel} drop to ${weekdays.weakest.rate}%. Pre-commit 2m Floors before every ${weekdays.weakest.shortLabel}.`,
      });
    }
  }

  // PAST: Top Excuse Bottleneck
  const excuses = computeExcuseBreakdown(data, todayStr, 60);
  if (excuses.length > 0) {
    const top = excuses[0];
    insights.push({
      id: 'past-excuse',
      horizon: 'past',
      tone: 'amber',
      title: `Top failure mode: ${top.reason} (${top.percent}%)`,
      detail: `${top.count} logged misses/relapses share this root cause. Fix the environment trigger once instead of fighting willpower daily.`,
    });
  }

  // PAST: Cross-Correlation between Quit Vice relapses & Habit misses
  const vices = activeHabits.filter((h) => h.mode === 'vice');
  const buildHabits = activeHabits.filter((h) => h.mode === 'build' && !h.paused);
  if (vices.length > 0 && buildHabits.length > 0) {
    let relapseDays = 0;
    let relapseDayMissSum = 0;
    let cleanDays = 0;
    let cleanDayMissSum = 0;
    for (let i = 1; i <= 60; i++) {
      const d = addDays(todayStr, -i);
      const anyRelapse = vices.some((v) => data.habitLogs[logKey(v.id, d)]?.status === 'relapse');
      const missCount = buildHabits.filter(
        (h) => data.habitLogs[logKey(h.id, d)]?.status === 'missed'
      ).length;
      if (anyRelapse) {
        relapseDays++;
        relapseDayMissSum += missCount;
      } else {
        cleanDays++;
        cleanDayMissSum += missCount;
      }
    }
    if (relapseDays >= 2 && cleanDays >= 5) {
      const avgRelapse = relapseDayMissSum / relapseDays;
      const avgClean = cleanDayMissSum / cleanDays;
      if (avgRelapse > avgClean + 0.35) {
        insights.push({
          id: 'past-corr',
          horizon: 'past',
          tone: 'danger',
          title: 'Vice relapses sabotage next-day habits',
          detail: `On relapse days you average ${avgRelapse.toFixed(1)} missed habits vs ${avgClean.toFixed(1)} on clean days. Protect your clean streak first.`,
        });
      }
    }
  }

  // PRESENT: 7d vs 30d Momentum Shift
  const c7 = computeRollingConsistency(data, 7, todayStr);
  const c30 = computeRollingConsistency(data, 30, todayStr);
  if (c30 > 0) {
    const diff = c7 - c30;
    insights.push({
      id: 'present-momentum',
      horizon: 'present',
      tone: diff >= 0 ? 'emerald' : 'amber',
      title: diff >= 0 ? `Momentum rising (+${diff}% vs 30d)` : `Momentum slipping (${diff}% vs 30d)`,
      detail:
        diff >= 0
          ? `Your 7-day execution (${c7}%) is outperforming your 30-day baseline (${c30}%). Raise standards on one bottleneck habit.`
          : `7-day average (${c7}%) trails your 30-day baseline (${c30}%). Activate Low Battery Mode and hit 2m Floors to rebuild velocity.`,
    });
  }

  // PRESENT: Peak Time Block
  const tbRates = computeTimeBlockRates(data, todayStr, 60).filter((t) => t.total >= 5);
  if (tbRates.length >= 2) {
    const topBlock = tbRates.reduce((m, c) => (c.rate > m.rate ? c : m));
    const lowBlock = tbRates.reduce((m, c) => (c.rate < m.rate ? c : m));
    if (topBlock.slot !== lowBlock.slot) {
      insights.push({
        id: 'present-peak-block',
        horizon: 'present',
        tone: 'sky',
        title: `Peak window: ${topBlock.label} (${topBlock.rate}%)`,
        detail: `Move your hardest MIT into ${topBlock.label}. ${lowBlock.label} currently drops to ${lowBlock.rate}%.`,
      });
    }
  }

  // FUTURE: Closest Habit to Automaticity (75% Strength)
  const building = buildHabits
    .map((h) => ({ h, proj: projectAutomaticityDate(data, h, todayStr) }))
    .filter((x) => !x.proj.reached && x.proj.daysAway > 0 && x.proj.daysAway < 180)
    .sort((a, b) => a.proj.daysAway - b.proj.daysAway);
  if (building.length > 0) {
    const best = building[0];
    insights.push({
      id: 'future-auto',
      horizon: 'future',
      tone: 'emerald',
      title: `${best.h.title} locks in ~${best.proj.daysAway} days`,
      detail: `At your recent ${best.proj.assumedRatePct}% pace, it reaches 75% Automaticity around ${formatReadableDate(best.proj.targetDate)}.`,
    });
  }

  // FUTURE: Tomorrow Risk Check
  const tomorrow = addDays(todayStr, 1);
  const tomDow = getDayOfWeek(tomorrow);
  if (weekdays.weakest && tomDow === weekdays.weakest.dow && weekdays.weakest.rate < 70) {
    insights.push({
      id: 'future-tom-risk',
      horizon: 'future',
      tone: 'amber',
      title: `Tomorrow is ${weekdays.weakest.fullLabel.slice(0, -1)} (high-risk day)`,
      detail: `Historical rate is ${weekdays.weakest.rate}%. Reduce friction tonight and lock 3 concrete MITs before sleep.`,
    });
  }

  return insights.slice(0, 6);
}

/**
 * Checks if tomorrow poses a statistical execution risk for the Tomorrow Planner card.
 */
export function getTomorrowForecast(
  data: AppData,
  todayStr: string
): {
  date: string;
  label: string;
  weekdayRate: number | null;
  isWeakestDay: boolean;
  scheduledCount: number;
  mitsLocked: number;
} {
  const tomorrow = addDays(todayStr, 1);
  const weekdays = computeWeekdayRates(data, todayStr, 90);
  const dow = getDayOfWeek(tomorrow);
  const stat = weekdays.stats.find((s) => s.dow === dow);
  const scheduledCount = data.habits.filter(
    (h) => !h.archived && !h.paused && h.mode === 'build' && isHabitScheduledOn(h, tomorrow, data)
  ).length;
  const mitsLocked = data.mits.filter((m) => m.date === tomorrow).length;

  return {
    date: tomorrow,
    label: formatReadableDate(tomorrow),
    weekdayRate: stat && stat.sampleDays > 0 ? stat.rate : null,
    isWeakestDay: Boolean(weekdays.weakest && weekdays.weakest.dow === dow && (stat?.rate ?? 100) < 72),
    scheduledCount,
    mitsLocked,
  };
}

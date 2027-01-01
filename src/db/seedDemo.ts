import {
  DEFAULT_SETTINGS,
  SCHEMA_VERSION,
  type AccentTheme,
  type AppData,
  type Goal,
  type Habit,
  type HabitLog,
  type MissReason,
  type MIT,
  type TimerSession,
} from '../types/models';
import { addDays, getDayOfWeek, getStartOfWeekMonday, parseLocalDate, toLocalDateStr } from '../utils/dates';
import { logKey } from '../utils/engine';

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDemoData(
  currentTheme: 'dark' | 'light' = 'dark',
  accentTheme: AccentTheme = 'emerald'
): AppData {
  const today = toLocalDateStr();
  const totalHistoryDays = 62; // 62+ days so 66-day automaticity curve & HabitKit 18-week grid glow richly!
  const startDate = addDays(today, -totalHistoryDays);
  const rand = mulberry32(20261231);

  const goals: Goal[] = [
    {
      id: 'goal_ship',
      title: 'Ship v1.0 Product & Hit 100 Deep Hours',
      why: 'Stop drifting in tutorials; build and ship a tool real users pay for.',
      metricLabel: '100 deep-work hrs',
      targetDays: 90,
      startDate,
      endDate: addDays(startDate, 90),
      status: 'active',
      color: 'emerald',
      preMortemObstacle: 'Opening Slack/X before the first 50m sprint kills deep focus.',
      preMortemPlan: 'If tempted before 11 AM, launch Focus Timer in airplane mode for 15m.',
      createdAt: parseLocalDate(startDate).getTime(),
    },
    {
      id: 'goal_physique',
      title: 'Lean Strength & 120g Daily Protein',
      why: 'Consistent physical energy directly multiplies cognitive output.',
      metricLabel: '90-day conditioning block',
      targetDays: 90,
      startDate,
      endDate: addDays(startDate, 90),
      status: 'active',
      color: 'sky',
      preMortemObstacle: 'Skipping Sunday meal prep causes weekday takeout & low protein.',
      preMortemPlan: 'If Sunday gets busy, buy rotisserie chicken + whey backup immediately.',
      createdAt: parseLocalDate(startDate).getTime(),
    },
    {
      id: 'goal_mind',
      title: 'Cut Dopamine Leaks & Read 4 Books',
      why: 'Reclaim attention span by cutting late-night scrolling and reading daily.',
      metricLabel: '4 non-fiction books',
      targetDays: 90,
      startDate,
      endDate: addDays(startDate, 90),
      status: 'active',
      color: 'amber',
      preMortemObstacle: 'Bringing phone into bedroom after 10:30 PM leads to 60m scroll loops.',
      preMortemPlan: 'If midnight urge spikes, run 90s SOS Urge Surf & put phone in kitchen.',
      createdAt: parseLocalDate(startDate).getTime(),
    },
  ];

  const habits: Habit[] = [
    {
      id: 'hab_deepwork',
      title: 'Deep Work Sprint',
      mode: 'build',
      type: 'timed',
      target: 50,
      unit: 'min',
      cueTrigger: 'After pouring morning coffee',
      cueAction: 'Start 50m distraction-free build sprint',
      floorDescription: 'Open project and write 10 lines (2 min)',
      identityStatement: 'I am a builder who ships deep work daily.',
      color: 'cyan',
      scheduleType: 'daily',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      weeklyTarget: 7,
      goalId: 'goal_ship',
      timeBlock: 'deep_work',
      sortOrder: 0,
      archived: false,
      createdAt: startDate,
    },
    {
      id: 'hab_protein',
      title: 'Protein Target',
      mode: 'build',
      type: 'quantitative',
      target: 120,
      unit: 'g protein',
      cueTrigger: 'After first meal at 12:30 PM',
      cueAction: 'Log protein until hitting 120g',
      floorDescription: 'Drink 1 scoop whey (30g)',
      identityStatement: 'I fuel my body for peak output.',
      color: 'emerald',
      scheduleType: 'daily',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      weeklyTarget: 7,
      goalId: 'goal_physique',
      timeBlock: 'afternoon',
      sortOrder: 1,
      archived: false,
      createdAt: startDate,
    },
    {
      id: 'hab_read',
      title: 'Non-Fiction Reading',
      mode: 'build',
      type: 'quantitative',
      target: 25,
      unit: 'pages',
      cueTrigger: 'After dinner dishes are cleared',
      cueAction: 'Read 25 pages on paper',
      floorDescription: 'Read 2 pages before bed',
      identityStatement: 'I am a sharp reader who learns daily.',
      color: 'amber',
      scheduleType: 'daily',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      weeklyTarget: 7,
      goalId: 'goal_mind',
      timeBlock: 'evening',
      sortOrder: 2,
      archived: false,
      createdAt: startDate,
    },
    {
      id: 'hab_lift',
      title: 'Strength Training',
      mode: 'build',
      type: 'binary',
      target: 1,
      unit: 'session',
      cueTrigger: 'After closing laptop at 5:30 PM',
      cueAction: 'Complete 45-min compound lift',
      floorDescription: '20 pushups + 20 air squats at home',
      identityStatement: 'I am an athlete who trains consistently.',
      color: 'lime',
      scheduleType: 'weekly_target',
      weekdays: [1, 3, 5, 6],
      weeklyTarget: 4,
      goalId: 'goal_physique',
      timeBlock: 'afternoon',
      sortOrder: 3,
      archived: false,
      createdAt: startDate,
    },
    {
      id: 'hab_walk',
      title: 'Morning Sunlight Walk',
      mode: 'build',
      type: 'timed',
      target: 20,
      unit: 'min',
      cueTrigger: 'After brushing teeth',
      cueAction: 'Walk outside without headphones',
      floorDescription: '5 minutes on balcony/street',
      identityStatement: 'I own the first hour of every morning.',
      color: 'orange',
      scheduleType: 'daily',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      weeklyTarget: 7,
      goalId: 'goal_physique',
      timeBlock: 'morning',
      sortOrder: 4,
      archived: false,
      createdAt: startDate,
    },
    {
      id: 'hab_review',
      title: 'Zero-Inbox Shutdown Note',
      mode: 'build',
      type: 'binary',
      target: 1,
      unit: 'done',
      cueTrigger: 'After wrapping last work block',
      cueAction: 'Write 1-line shutdown log & lock MITs',
      floorDescription: 'Pick just 1 MIT for tomorrow',
      identityStatement: 'I close every day intentionally.',
      color: 'sky',
      scheduleType: 'weekdays',
      weekdays: [1, 2, 3, 4, 5],
      weeklyTarget: 5,
      goalId: 'goal_ship',
      timeBlock: 'evening',
      sortOrder: 5,
      archived: false,
      createdAt: startDate,
    },
    // Quit Vices with Urges Surfed + Reclaimed Time/Money!
    {
      id: 'vice_scroll',
      title: 'Late-Night Doomscrolling',
      mode: 'vice',
      type: 'binary',
      target: 1,
      unit: 'clean',
      cueTrigger: 'Phone stays outside bedroom after 10:30 PM',
      cueAction: 'Read paperback instead',
      floorDescription: 'Plug phone in kitchen charger right now',
      identityStatement: 'I protect my focus and sleep fiercely.',
      color: 'rose',
      scheduleType: 'daily',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      weeklyTarget: 7,
      goalId: 'goal_mind',
      timeBlock: 'evening',
      sortOrder: 6,
      archived: false,
      createdAt: startDate,
      viceStartAt: parseLocalDate(startDate).getTime(),
      savedMinutesPerDay: 75,
      savedCostPerDay: 0,
      urgesSurfed: 7,
    },
    {
      id: 'vice_sugar',
      title: 'Ultra-Processed Sugar',
      mode: 'vice',
      type: 'binary',
      target: 1,
      unit: 'clean',
      cueTrigger: 'When afternoon craving hits at 3 PM',
      cueAction: 'Drink sparkling water + black coffee',
      floorDescription: 'Wait 10 minutes before deciding',
      identityStatement: 'I choose steady energy over cheap dopamine.',
      color: 'teal',
      scheduleType: 'daily',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      weeklyTarget: 7,
      goalId: 'goal_physique',
      timeBlock: 'afternoon',
      sortOrder: 7,
      archived: false,
      createdAt: startDate,
      viceStartAt: parseLocalDate(startDate).getTime(),
      savedMinutesPerDay: 10,
      savedCostPerDay: 180,
      urgesSurfed: 11,
    },
  ];

  const missReasons: MissReason[] = [
    'Poor Planning',
    'Low Energy',
    'Distracted',
    'Poor Planning',
    'Low Energy',
    'Distracted',
    'Emergency',
  ];

  const habitLogs: Record<string, HabitLog> = {};
  const timerSessions: TimerSession[] = [];

  for (let i = totalHistoryDays; i >= 0; i--) {
    const date = addDays(today, -i);
    const dow = getDayOfWeek(date);
    const isSunday = dow === 0;
    const isSaturday = dow === 6;
    const isToday = i === 0;
    const isYesterday = i === 1;
    const ts = parseLocalDate(date).getTime();

    if (isToday) {
      habitLogs[logKey('hab_walk', date)] = {
        id: logKey('hab_walk', date),
        habitId: 'hab_walk',
        date,
        status: 'full',
        value: 22,
        updatedAt: ts - 3_600_000,
      };
      habitLogs[logKey('hab_protein', date)] = {
        id: logKey('hab_protein', date),
        habitId: 'hab_protein',
        date,
        status: 'floor',
        value: 75,
        updatedAt: ts - 1_800_000,
      };
      continue;
    }

    // Deep Work: ramps up nicely so the 66-day strength curve rises visibly!
    const earlyRamp = i > 42 ? 0.36 : 0.14;
    if (i <= 18) {
      const floor = i === 9 || i === 4;
      const mins = floor ? 12 : 50 + Math.floor(rand() * 25);
      habitLogs[logKey('hab_deepwork', date)] = {
        id: logKey('hab_deepwork', date),
        habitId: 'hab_deepwork',
        date,
        status: floor ? 'floor' : 'full',
        value: mins,
        updatedAt: ts,
      };
      timerSessions.push({
        id: `ts_dw_${i}`,
        habitId: 'hab_deepwork',
        mitId: null,
        mode: 'pomodoro',
        durationSeconds: mins * 60,
        date,
        startedAt: ts - 14_000_000,
        endedAt: ts - 14_000_000 + mins * 60_000,
      });
    } else if ((isSunday && rand() < 0.62) || rand() < earlyRamp) {
      habitLogs[logKey('hab_deepwork', date)] = {
        id: logKey('hab_deepwork', date),
        habitId: 'hab_deepwork',
        date,
        status: 'missed',
        value: 0,
        missReason: missReasons[Math.floor(rand() * missReasons.length)],
        updatedAt: ts,
      };
    } else {
      const floor = rand() < 0.18;
      const mins = floor ? 12 : 50 + Math.floor(rand() * 15);
      habitLogs[logKey('hab_deepwork', date)] = {
        id: logKey('hab_deepwork', date),
        habitId: 'hab_deepwork',
        date,
        status: floor ? 'floor' : 'full',
        value: mins,
        updatedAt: ts,
      };
    }

    // Protein Target
    const pRand = rand();
    if ((isSunday && pRand < 0.55) || pRand < (i > 40 ? 0.25 : 0.12)) {
      habitLogs[logKey('hab_protein', date)] = {
        id: logKey('hab_protein', date),
        habitId: 'hab_protein',
        date,
        status: 'missed',
        value: 60,
        missReason: pRand < 0.1 ? 'Low Energy' : 'Poor Planning',
        updatedAt: ts,
      };
    } else if (pRand < 0.3) {
      habitLogs[logKey('hab_protein', date)] = {
        id: logKey('hab_protein', date),
        habitId: 'hab_protein',
        date,
        status: 'floor',
        value: 90,
        updatedAt: ts,
      };
    } else {
      habitLogs[logKey('hab_protein', date)] = {
        id: logKey('hab_protein', date),
        habitId: 'hab_protein',
        date,
        status: 'full',
        value: 120 + Math.floor(rand() * 20),
        updatedAt: ts,
      };
    }

    // Reading — missed yesterday to showcase Never Miss Twice!
    if (isYesterday) {
      habitLogs[logKey('hab_read', date)] = {
        id: logKey('hab_read', date),
        habitId: 'hab_read',
        date,
        status: 'missed',
        value: 0,
        missReason: 'Distracted',
        note: 'Late work call pushed bedtime past midnight.',
        updatedAt: ts,
      };
    } else {
      const rRand = rand();
      if ((isSunday && rRand < 0.5) || rRand < 0.18) {
        habitLogs[logKey('hab_read', date)] = {
          id: logKey('hab_read', date),
          habitId: 'hab_read',
          date,
          status: 'missed',
          value: 0,
          missReason: rRand < 0.08 ? 'Emergency' : 'Distracted',
          updatedAt: ts,
        };
      } else if (rRand < 0.36) {
        habitLogs[logKey('hab_read', date)] = {
          id: logKey('hab_read', date),
          habitId: 'hab_read',
          date,
          status: 'floor',
          value: 5,
          updatedAt: ts,
        };
      } else {
        habitLogs[logKey('hab_read', date)] = {
          id: logKey('hab_read', date),
          habitId: 'hab_read',
          date,
          status: 'full',
          value: 25 + Math.floor(rand() * 14),
          updatedAt: ts,
        };
      }
    }

    // Strength Training (4x/wk)
    if (dow === 1 || dow === 3 || dow === 5 || (isSaturday && rand() < 0.85)) {
      habitLogs[logKey('hab_lift', date)] = {
        id: logKey('hab_lift', date),
        habitId: 'hab_lift',
        date,
        status: rand() < 0.16 ? 'floor' : 'full',
        value: 1,
        updatedAt: ts,
      };
    }

    // Morning Walk
    if ((isSunday && rand() < 0.45) || rand() < 0.11) {
      habitLogs[logKey('hab_walk', date)] = {
        id: logKey('hab_walk', date),
        habitId: 'hab_walk',
        date,
        status: 'missed',
        value: 0,
        missReason: 'Low Energy',
        updatedAt: ts,
      };
    } else if (rand() < 0.1) {
      habitLogs[logKey('hab_walk', date)] = {
        id: logKey('hab_walk', date),
        habitId: 'hab_walk',
        date,
        status: 'floor',
        value: 8,
        updatedAt: ts,
      };
    } else {
      habitLogs[logKey('hab_walk', date)] = {
        id: logKey('hab_walk', date),
        habitId: 'hab_walk',
        date,
        status: 'full',
        value: 20 + Math.floor(rand() * 10),
        updatedAt: ts,
      };
    }

    // Zero-Inbox Shutdown (Mon-Fri)
    if (dow >= 1 && dow <= 5) {
      if (rand() < 0.18) {
        habitLogs[logKey('hab_review', date)] = {
          id: logKey('hab_review', date),
          habitId: 'hab_review',
          date,
          status: 'missed',
          value: 0,
          missReason: 'Poor Planning',
          updatedAt: ts,
        };
      } else {
        habitLogs[logKey('hab_review', date)] = {
          id: logKey('hab_review', date),
          habitId: 'hab_review',
          date,
          status: 'full',
          value: 1,
          updatedAt: ts,
        };
      }
    }

    // Quit Vices
    if (i === 48 || i === 31 || i === 19 || i === 6) {
      const trigger = i === 19 ? 'Late Night' : i === 31 ? 'Stress' : i === 48 ? 'Phone Loop' : 'Boredom';
      const relAt = Date.now() - i * 86_400_000 + 3_600_000;
      habitLogs[logKey('vice_scroll', date)] = {
        id: logKey('vice_scroll', date),
        habitId: 'vice_scroll',
        date,
        status: 'relapse',
        value: 1,
        relapseTrigger: trigger,
        relapseAt: relAt,
        relapses: [{ at: relAt, trigger }],
        updatedAt: relAt,
      };
    }
    if (i === 42 || i === 24 || i === 14) {
      const trigger = i === 24 ? 'Social Pressure' : 'Fatigue';
      const relAt = Date.now() - i * 86_400_000 + 18_000_000;
      habitLogs[logKey('vice_sugar', date)] = {
        id: logKey('vice_sugar', date),
        habitId: 'vice_sugar',
        date,
        status: 'relapse',
        value: 1,
        relapseTrigger: trigger,
        relapseAt: relAt,
        relapses: [{ at: relAt, trigger }],
        updatedAt: relAt,
      };
    }
  }

  // MITs across the past 30 days + today
  const mits: MIT[] = [];
  const sampleMitTitles = [
    'Finish core API schema & migrations',
    'Draft launch landing page copy',
    'Record 2-minute product walkthrough',
    'Refactor dashboard query latency',
    'Run 5x5 heavy barbell session',
    'Meal prep 4 high-protein lunches',
    'Review & prune quarterly reading notes',
    'Send outreach emails to 5 beta users',
    'Ship mobile responsive nav fixes',
    'Audit weekly calorie & sleep metrics',
  ];

  for (let i = 30; i >= 1; i--) {
    const d = addDays(today, -i);
    const goalIds = ['goal_ship', 'goal_physique', 'goal_mind'];
    const blocks = ['morning', 'deep_work', 'afternoon'] as const;
    for (let k = 0; k < 3; k++) {
      const done = getDayOfWeek(d) === 0 ? rand() < 0.45 : rand() < 0.78;
      mits.push({
        id: `mit_${i}_${k}`,
        title: sampleMitTitles[(i * 3 + k) % sampleMitTitles.length],
        date: d,
        originalDate: d,
        completed: done,
        completedAt: done ? parseLocalDate(d).getTime() : undefined,
        goalId: goalIds[(i + k) % 3],
        timeBlock: blocks[k],
        createdAt: parseLocalDate(d).getTime() - 28_800_000,
        sortOrder: k,
      });
    }
  }

  mits.push(
    {
      id: 'mit_today_0',
      title: 'Finalize onboarding flow copy & empty states',
      date: today,
      originalDate: today,
      completed: true,
      completedAt: Date.now() - 7_200_000,
      goalId: 'goal_ship',
      timeBlock: 'deep_work',
      createdAt: Date.now() - 18_000_000,
      sortOrder: 0,
    },
    {
      id: 'mit_today_1',
      title: 'Message 3 power users for brutal product feedback',
      date: today,
      originalDate: addDays(today, -2),
      completed: false,
      goalId: 'goal_ship',
      timeBlock: 'afternoon',
      createdAt: Date.now() - 2 * 86_400_000,
      sortOrder: 1,
    },
    {
      id: 'mit_today_2',
      title: 'Complete lower-body session & hit protein floor',
      date: today,
      originalDate: today,
      completed: false,
      goalId: 'goal_physique',
      timeBlock: 'evening',
      createdAt: Date.now() - 18_000_000,
      sortOrder: 2,
    }
  );

  const inbox = [
    {
      id: 'inb_1',
      text: 'Replace frayed running shoes before next 10k block',
      createdAt: Date.now() - 5_400_000,
      goalId: 'goal_physique',
      archived: false,
    },
    {
      id: 'inb_2',
      text: 'Benchmark cold-start bundle size after icon cleanup',
      createdAt: Date.now() - 14_400_000,
      goalId: 'goal_ship',
      archived: false,
    },
    {
      id: 'inb_3',
      text: 'Order paperback copy of "The War of Art"',
      createdAt: Date.now() - 86_400_000,
      goalId: 'goal_mind',
      archived: false,
    },
  ];

  const shutdowns: AppData['shutdowns'] = {};
  for (let i = 7; i >= 1; i--) {
    const d = addDays(today, -i);
    shutdowns[d] = {
      date: d,
      completedAt: parseLocalDate(d).getTime() + 36_000_000,
      energyRating: i % 3 === 0 ? 6 : 8,
      focusRating: i === 2 ? 5 : 8,
      takeaway:
        i === 1
          ? 'Skipped reading after checking Slack at 10 PM. Phone out of office tonight.'
          : i === 4
          ? 'Morning sprint before checking messages saved the whole day.'
          : 'Hit minimum floors instead of zero when afternoon fatigue hit.',
      lockedTomorrowMitIds: [],
    };
  }

  const morningPledges: AppData['morningPledges'] = {};
  for (let i = 5; i >= 1; i--) {
    const d = addDays(today, -i);
    morningPledges[d] = {
      date: d,
      at: parseLocalDate(d).getTime() - 14_400_000,
      intention: 'Zero excuses before noon.',
    };
  }

  const lastWeekMon = addDays(getStartOfWeekMonday(today), -7);
  const reviews: AppData['reviews'] = {
    [lastWeekMon]: {
      weekKey: lastWeekMon,
      worked: 'Starting Deep Work before opening any messaging apps kept streak unbroken.',
      broke: 'Sunday meal planning slipped, causing two protein misses and low energy.',
      strictRule: 'Prep Sunday lunches by 4 PM and plug phone outside bedroom at 10:30 PM.',
      completedAt: parseLocalDate(addDays(lastWeekMon, 6)).getTime() + 30_000_000,
    },
  };

  const energyModes: AppData['energyModes'] = {
    [addDays(today, -1)]: 'steady',
    [addDays(today, -2)]: 'peak',
    [addDays(today, -3)]: 'low',
    [addDays(today, -4)]: 'peak',
  };

  const futureLetters: AppData['futureLetters'] = [
    {
      id: 'let_unlocked_1',
      title: '30 Days From Starting Again',
      body: 'Remember why you built this system: zero excuses, floor wins on bad days, and honest numbers every night. If you stayed above 70% consistency, you already beat the old version of you.',
      createdDate: addDays(today, -30),
      unlockDate: today,
      createdAt: parseLocalDate(addDays(today, -30)).getTime(),
    },
    {
      id: 'let_sealed_1',
      title: 'Check-In at Day 90 Finish Line',
      body: 'Did you ship v1.0, keep late-night scrolling out of the bedroom, and protect Sundays? Open this only after earning the full 90-day block.',
      createdDate: today,
      unlockDate: addDays(today, 28),
      createdAt: Date.now(),
    },
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    goals,
    habits,
    habitLogs,
    mits,
    inbox,
    shutdowns,
    reviews,
    timerSessions,
    morningPledges,
    energyModes,
    futureLetters,
    settings: {
      ...DEFAULT_SETTINGS,
      theme: currentTheme,
      accentTheme,
      demoLoaded: true,
      dismissedEmptyBanner: true,
      lastRolloverDate: today,
    },
  };
}

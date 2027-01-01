export const SCHEMA_VERSION = 3;

export type TabId = 'today' | 'habits' | 'plan' | 'analytics' | 'review';

export type AccentTheme = 'emerald' | 'volt' | 'ember' | 'cyan';

export const ACCENT_THEMES: {
  id: AccentTheme;
  name: string;
  tagline: string;
  swatch: string;
  swatch2: string;
}[] = [
  { id: 'emerald', name: 'Emerald', tagline: 'Obsidian · High-Output', swatch: '#10b981', swatch2: '#2dd4bf' },
  { id: 'volt', name: 'Volt', tagline: 'Carbon · Athletic Strain', swatch: '#a3e635', swatch2: '#38bdf8' },
  { id: 'ember', name: 'Ember', tagline: 'Charcoal · Solar Focus', swatch: '#f97316', swatch2: '#fbbf24' },
  { id: 'cyan', name: 'Glacier', tagline: 'Abyss · Deep Clarity', swatch: '#06b6d4', swatch2: '#60a5fa' },
];

export type HabitColor =
  | 'emerald'
  | 'teal'
  | 'cyan'
  | 'sky'
  | 'amber'
  | 'orange'
  | 'rose'
  | 'lime';

export const HABIT_COLORS: { id: HabitColor; hex: string; soft: string; label: string }[] = [
  { id: 'emerald', hex: '#10b981', soft: 'rgba(16, 185, 129, 0.14)', label: 'Emerald' },
  { id: 'teal', hex: '#14b8a6', soft: 'rgba(20, 184, 166, 0.14)', label: 'Teal' },
  { id: 'cyan', hex: '#06b6d4', soft: 'rgba(6, 182, 212, 0.14)', label: 'Cyan' },
  { id: 'sky', hex: '#38bdf8', soft: 'rgba(56, 189, 248, 0.14)', label: 'Sky' },
  { id: 'lime', hex: '#84cc16', soft: 'rgba(132, 204, 22, 0.14)', label: 'Lime' },
  { id: 'amber', hex: '#f59e0b', soft: 'rgba(245, 158, 11, 0.14)', label: 'Amber' },
  { id: 'orange', hex: '#f97316', soft: 'rgba(249, 115, 22, 0.14)', label: 'Orange' },
  { id: 'rose', hex: '#f43f5e', soft: 'rgba(244, 63, 94, 0.14)', label: 'Rose' },
];

export function getHabitColorHex(color?: HabitColor): string {
  return HABIT_COLORS.find((c) => c.id === color)?.hex ?? '#10b981';
}

export function getHabitColorSoft(color?: HabitColor): string {
  return HABIT_COLORS.find((c) => c.id === color)?.soft ?? 'rgba(16, 185, 129, 0.14)';
}

export type TimeBlockSlot = 'morning' | 'deep_work' | 'afternoon' | 'evening';

export const TIME_BLOCKS: {
  id: TimeBlockSlot;
  label: string;
  window: string;
  color: string;
  startHour: number;
  endHour: number;
}[] = [
  { id: 'morning', label: 'Morning', window: '06:00 – 09:00', color: '#f59e0b', startHour: 5, endHour: 9 },
  { id: 'deep_work', label: 'Deep Work', window: '09:00 – 13:00', color: '#06b6d4', startHour: 9, endHour: 13 },
  { id: 'afternoon', label: 'Afternoon', window: '13:00 – 18:00', color: '#10b981', startHour: 13, endHour: 18 },
  { id: 'evening', label: 'Evening', window: '18:00 – 22:00', color: '#f97316', startHour: 18, endHour: 24 },
];

export function getCurrentTimeBlock(date: Date = new Date()): TimeBlockSlot {
  const hr = date.getHours();
  if (hr < 9) return 'morning';
  if (hr < 13) return 'deep_work';
  if (hr < 18) return 'afternoon';
  return 'evening';
}

export type MissReason = 'Low Energy' | 'Distracted' | 'Poor Planning' | 'Emergency';

export const MISS_REASONS: MissReason[] = [
  'Low Energy',
  'Distracted',
  'Poor Planning',
  'Emergency',
];

export const RELAPSE_TRIGGERS = [
  'Stress',
  'Boredom',
  'Late Night',
  'Social Pressure',
  'Fatigue',
  'Phone Loop',
] as const;

export type GoalColor = 'emerald' | 'sky' | 'amber' | 'rose' | 'slate';

export const GOAL_COLORS: { id: GoalColor; hex: string; label: string }[] = [
  { id: 'emerald', hex: '#10b981', label: 'Emerald' },
  { id: 'sky', hex: '#38bdf8', label: 'Sky' },
  { id: 'amber', hex: '#f59e0b', label: 'Amber' },
  { id: 'rose', hex: '#f43f5e', label: 'Rose' },
  { id: 'slate', hex: '#94a3b8', label: 'Slate' },
];

export type EnergyMode = 'peak' | 'steady' | 'low';

export interface Goal {
  id: string;
  title: string;
  why: string;
  metricLabel: string;
  targetDays: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: 'active' | 'completed' | 'archived';
  color: GoalColor;
  preMortemObstacle?: string; // Future: #1 failure mode predicted ahead of time
  preMortemPlan?: string; // Future: If-Then rescue protocol
  createdAt: number;
}

export type HabitMode = 'build' | 'vice';
export type HabitType = 'binary' | 'quantitative' | 'timed';
export type ScheduleType = 'daily' | 'weekdays' | 'weekly_target';

export interface Habit {
  id: string;
  title: string;
  mode: HabitMode;
  type: HabitType;
  target: number;
  unit: string;
  cueTrigger: string;
  cueAction: string;
  floorDescription: string;
  identityStatement?: string;
  color?: HabitColor;
  scheduleType: ScheduleType;
  weekdays: number[];
  weeklyTarget: number;
  goalId: string | null;
  timeBlock: TimeBlockSlot | null;
  sortOrder: number;
  archived: boolean;
  paused?: boolean;
  createdAt: string;
  viceStartAt?: number;
  savedMinutesPerDay?: number;
  savedCostPerDay?: number;
  urgesSurfed?: number;
}

export type HabitLogStatus = 'full' | 'floor' | 'missed' | 'freeze' | 'relapse';

export interface RelapseEvent {
  at: number;
  trigger: string;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string;
  status: HabitLogStatus;
  value: number;
  missReason?: MissReason;
  relapseTrigger?: string;
  relapseAt?: number;
  relapses?: RelapseEvent[];
  note?: string;
  updatedAt: number;
}

export interface MIT {
  id: string;
  title: string;
  date: string;
  originalDate: string;
  completed: boolean;
  completedAt?: number;
  goalId: string | null;
  timeBlock: TimeBlockSlot | null;
  createdAt: number;
  sortOrder: number;
}

export interface InboxItem {
  id: string;
  text: string;
  createdAt: number;
  goalId: string | null;
  tag?: string;
  archived: boolean;
}

export interface DayShutdown {
  date: string;
  completedAt: number;
  energyRating: number;
  focusRating: number;
  takeaway: string;
  lockedTomorrowMitIds: string[];
}

export interface WeeklyReview {
  weekKey: string;
  worked: string;
  broke: string;
  strictRule: string;
  completedAt: number;
}

export interface TimerSession {
  id: string;
  habitId: string | null;
  mitId: string | null;
  mode: 'pomodoro' | 'stopwatch';
  durationSeconds: number;
  date: string;
  startedAt: number;
  endedAt: number;
}

export interface DailyPledge {
  date: string;
  at: number;
  intention?: string;
}

export interface FutureLetter {
  id: string;
  title: string;
  body: string;
  createdDate: string; // YYYY-MM-DD
  unlockDate: string; // YYYY-MM-DD
  createdAt: number;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  accentTheme: AccentTheme;
  currencySymbol: string;
  soundEnabled: boolean;
  pomodoroFocusMin: number;
  pomodoroBreakMin: number;
  dismissedEmptyBanner: boolean;
  demoLoaded: boolean;
  lastRolloverDate: string | null;
}

export interface AppData {
  schemaVersion: number;
  goals: Goal[];
  habits: Habit[];
  habitLogs: Record<string, HabitLog>;
  mits: MIT[];
  inbox: InboxItem[];
  shutdowns: Record<string, DayShutdown>;
  reviews: Record<string, WeeklyReview>;
  timerSessions: TimerSession[];
  morningPledges: Record<string, DailyPledge>;
  energyModes: Record<string, EnergyMode>; // keyed by YYYY-MM-DD
  futureLetters: FutureLetter[];
  settings: AppSettings;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  accentTheme: 'emerald',
  currencySymbol: '₹',
  soundEnabled: true,
  pomodoroFocusMin: 25,
  pomodoroBreakMin: 5,
  dismissedEmptyBanner: false,
  demoLoaded: false,
  lastRolloverDate: null,
};

export function createEmptyAppData(
  theme: 'dark' | 'light' = 'dark',
  accentTheme: AccentTheme = 'emerald'
): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    goals: [],
    habits: [],
    habitLogs: {},
    mits: [],
    inbox: [],
    shutdowns: {},
    reviews: {},
    timerSessions: [],
    morningPledges: {},
    energyModes: {},
    futureLetters: [],
    settings: { ...DEFAULT_SETTINGS, theme, accentTheme },
  };
}

import {
  DEFAULT_SETTINGS,
  SCHEMA_VERSION,
  createEmptyAppData,
  type AppData,
  type Goal,
  type Habit,
  type HabitLog,
} from '../types/models';
import { DAY_NAMES_SHORT, getDayOfWeek, toLocalDateStr } from '../utils/dates';
import { computeDailyScore } from '../utils/engine';

const DB_NAME = 'axis_execution_os';
const DB_VERSION = 1;
const STORE_NAME = 'kv_state';
const STATE_KEY = 'root_app_data';
const FALLBACK_LS_KEY = 'axis_execution_os_v1';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function normalizeAppData(raw: Partial<AppData> | null | undefined): AppData {
  const empty = createEmptyAppData();
  if (!raw || typeof raw !== 'object') return empty;
  return {
    schemaVersion: SCHEMA_VERSION,
    goals: Array.isArray(raw.goals) ? raw.goals : [],
    habits: Array.isArray(raw.habits) ? raw.habits : [],
    habitLogs:
      raw.habitLogs && typeof raw.habitLogs === 'object' ? raw.habitLogs : {},
    mits: Array.isArray(raw.mits) ? raw.mits : [],
    inbox: Array.isArray(raw.inbox) ? raw.inbox : [],
    shutdowns:
      raw.shutdowns && typeof raw.shutdowns === 'object' ? raw.shutdowns : {},
    reviews:
      raw.reviews && typeof raw.reviews === 'object' ? raw.reviews : {},
    timerSessions: Array.isArray(raw.timerSessions) ? raw.timerSessions : [],
    morningPledges:
      raw.morningPledges && typeof raw.morningPledges === 'object'
        ? raw.morningPledges
        : {},
    energyModes:
      raw.energyModes && typeof raw.energyModes === 'object'
        ? raw.energyModes
        : {},
    futureLetters: Array.isArray(raw.futureLetters) ? raw.futureLetters : [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
    },
  };
}

export async function loadAppData(): Promise<AppData> {
  try {
    const db = await openDB();
    return await new Promise<AppData>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => {
        if (req.result) {
          resolve(normalizeAppData(req.result as Partial<AppData>));
        } else {
          // Check localStorage fallback if migrating or previously saved
          try {
            const ls = localStorage.getItem(FALLBACK_LS_KEY);
            if (ls) {
              resolve(normalizeAppData(JSON.parse(ls) as Partial<AppData>));
              return;
            }
          } catch {
            // ignore
          }
          resolve(createEmptyAppData());
        }
      };
      req.onerror = () => resolve(createEmptyAppData());
    });
  } catch {
    try {
      const ls = localStorage.getItem(FALLBACK_LS_KEY);
      if (ls) return normalizeAppData(JSON.parse(ls) as Partial<AppData>);
    } catch {
      // ignore
    }
    return createEmptyAppData();
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  const payload: AppData = { ...data, schemaVersion: SCHEMA_VERSION };
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(payload, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to write IndexedDB'));
    });
  } catch {
    // Fallback to localStorage cleanly
    try {
      localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(payload));
    } catch {
      // storage quota exceeded or blocked
    }
  }
}

export async function clearPersistedData(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(FALLBACK_LS_KEY);
  } catch {
    // ignore
  }
}

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAllDataJSON(data: AppData): void {
  const today = toLocalDateStr();
  const envelope = {
    app: 'AXIS Execution OS',
    exportedAt: new Date().toISOString(),
    schemaVersion: SCHEMA_VERSION,
    data,
  };
  triggerDownload(
    `axis-backup-${today}.json`,
    JSON.stringify(envelope, null, 2),
    'application/json'
  );
}

export async function parseImportJSON(file: File): Promise<AppData> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON file. Could not parse contents.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file must contain a JSON object.');
  }

  const obj = parsed as Record<string, unknown>;
  const candidate =
    obj.data && typeof obj.data === 'object'
      ? (obj.data as Partial<AppData>)
      : (obj as Partial<AppData>);

  if (
    !Array.isArray(candidate.habits) &&
    !Array.isArray(candidate.goals) &&
    !Array.isArray(candidate.mits)
  ) {
    throw new Error('File does not match AXIS backup format (missing habits/goals/MITs).');
  }

  return normalizeAppData(candidate);
}

function escapeCsvCell(val: string | number | undefined | null): string {
  const s = val === undefined || val === null ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportAnalyticsCSV(data: AppData): void {
  const today = toLocalDateStr();
  const goalMap = new Map<string, Goal>(data.goals.map((g) => [g.id, g]));
  const habitMap = new Map<string, Habit>(data.habits.map((h) => [h.id, h]));

  const headers = [
    'date',
    'day_of_week',
    'habit_or_vice',
    'mode',
    'tracking_type',
    'status',
    'value_logged',
    'target',
    'unit',
    'miss_reason_or_trigger',
    'linked_goal',
    'daily_execution_score_pct',
  ];

  const logs: HabitLog[] = Object.values(data.habitLogs).sort((a, b) =>
    a.date === b.date ? a.habitId.localeCompare(b.habitId) : a.date.localeCompare(b.date)
  );

  const scoreCache = new Map<string, number>();
  const rows: string[] = [headers.join(',')];

  for (const log of logs) {
    const habit = habitMap.get(log.habitId);
    if (!habit) continue;
    let score = scoreCache.get(log.date);
    if (score === undefined) {
      score = computeDailyScore(data, log.date).score;
      scoreCache.set(log.date, score);
    }
    const goal = habit.goalId ? goalMap.get(habit.goalId)?.title ?? '' : '';
    const reason = log.missReason ?? log.relapseTrigger ?? '';
    rows.push(
      [
        log.date,
        DAY_NAMES_SHORT[getDayOfWeek(log.date)],
        habit.title,
        habit.mode,
        habit.mode === 'vice' ? 'streak' : habit.type,
        log.status,
        log.value,
        habit.target,
        habit.unit,
        reason,
        goal,
        score,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  // Also append MIT rows for complete ownership export
  rows.push('');
  rows.push(['record_type', 'date', 'original_date', 'title', 'completed', 'linked_goal', 'time_block'].join(','));
  for (const mit of data.mits) {
    const goal = mit.goalId ? goalMap.get(mit.goalId)?.title ?? '' : '';
    rows.push(
      ['MIT', mit.date, mit.originalDate, mit.title, mit.completed ? 'yes' : 'no', goal, mit.timeBlock ?? '']
        .map(escapeCsvCell)
        .join(',')
    );
  }

  triggerDownload(`axis-analytics-${today}.csv`, rows.join('\n'), 'text/csv;charset=utf-8');
}

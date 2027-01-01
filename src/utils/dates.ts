export function toLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(dateStr: string, delta: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + delta);
  return toLocalDateStr(dt);
}

export function diffDays(later: string, earlier: string): number {
  const a = parseLocalDate(later).getTime();
  const b = parseLocalDate(earlier).getTime();
  return Math.round((a - b) / 86_400_000);
}

export function getDayOfWeek(dateStr: string): number {
  return parseLocalDate(dateStr).getDay(); // 0 = Sun, 6 = Sat
}

export const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const DAY_NAMES_FULL = [
  'Sundays',
  'Mondays',
  'Tuesdays',
  'Wednesdays',
  'Thursdays',
  'Fridays',
  'Saturdays',
] as const;

export const DAY_ORDER_MON_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;

export function getStartOfWeekMonday(dateStr: string): string {
  const dow = getDayOfWeek(dateStr);
  const offset = dow === 0 ? -6 : 1 - dow;
  return addDays(dateStr, offset);
}

export function getDatesBetween(startStr: string, endStr: string): string[] {
  const out: string[] = [];
  if (startStr > endStr) return out;
  let cursor = startStr;
  let guard = 0;
  while (cursor <= endStr && guard < 1500) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
    guard++;
  }
  return out;
}

export function getLastNDates(n: number, endDateStr: string): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    out.push(addDays(endDateStr, -i));
  }
  return out;
}

export function formatReadableDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatWeekRange(mondayStr: string): string {
  const start = parseLocalDate(mondayStr);
  const end = parseLocalDate(addDays(mondayStr, 6));
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  return `${start.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`;
}

export function formatMonthShort(dateStr: string): string {
  return parseLocalDate(dateStr).toLocaleDateString(undefined, { month: 'short' });
}

export function formatCleanDuration(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days >= 1) return `${days}d ${hours}h`;
  if (hours >= 1) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

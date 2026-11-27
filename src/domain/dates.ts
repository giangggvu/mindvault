/**
 * Calendar helpers. A "day key" is the local date as YYYY-MM-DD, so an entry
 * written at 23:30 belongs to that evening's day in the user's own time zone.
 */
export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayKey(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDayKey(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function addDays(key: DayKey, days: number): DayKey {
  const date = fromDayKey(key);
  date.setDate(date.getDate() + days);
  return toDayKey(date);
}

/** Monday of the week containing `key` (Vietnamese weeks start on Monday). */
export function startOfWeek(key: DayKey): DayKey {
  const date = fromDayKey(key);
  const offset = (date.getDay() + 6) % 7; // Mon=0 … Sun=6
  return addDays(key, -offset);
}

export function startOfMonth(key: DayKey): DayKey {
  return `${key.slice(0, 7)}-01`;
}

export function daysInMonth(key: DayKey): number {
  const date = fromDayKey(key);
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

const WEEKDAYS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function weekdayShortVi(key: DayKey): string {
  return WEEKDAYS_VI[fromDayKey(key).getDay()] ?? '';
}

/** "Thứ Năm, 27/11/2026" */
export function formatDayVi(key: DayKey): string {
  const date = fromDayKey(key);
  const day = date.getDay();
  const name = day === 0 ? 'Chủ nhật' : `Thứ ${['', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy'][day]}`;
  return `${name}, ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

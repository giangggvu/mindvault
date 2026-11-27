import { addDays, type DayKey } from './dates';

export interface StreakInfo {
  /** Consecutive days with an entry, ending today (or yesterday if today is still empty). */
  current: number;
  longest: number;
  wroteToday: boolean;
}

export function computeStreak(days: Iterable<DayKey>, today: DayKey): StreakInfo {
  const set = new Set(days);
  const wroteToday = set.has(today);

  let current = 0;
  let cursor = wroteToday ? today : addDays(today, -1);
  while (set.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  let longest = 0;
  for (const day of set) {
    if (set.has(addDays(day, -1))) continue; // not the start of a run
    let length = 1;
    let next = addDays(day, 1);
    while (set.has(next)) {
      length += 1;
      next = addDays(next, 1);
    }
    longest = Math.max(longest, length);
  }

  return { current, longest, wroteToday };
}

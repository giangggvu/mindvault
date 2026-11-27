import {
  addDays,
  daysInMonth,
  type DayKey,
  startOfMonth,
  startOfWeek,
  weekdayShortVi,
} from './dates';
import { EMOTIONS, type Emotion } from './emotions';

export type EmotionCounts = Record<Emotion, number>;

export interface Bucket {
  label: string;
  from: DayKey;
  to: DayKey; // inclusive
  counts: EmotionCounts;
  total: number;
}

interface Labeled {
  day: DayKey;
  emotion: Emotion;
}

export function emptyCounts(): EmotionCounts {
  return Object.fromEntries(EMOTIONS.map((e) => [e, 0])) as EmotionCounts;
}

export function countEmotions(entries: readonly Labeled[]): EmotionCounts {
  const counts = emptyCounts();
  for (const e of entries) counts[e.emotion] += 1;
  return counts;
}

/** Most frequent emotion; ties go to the one listed first in EMOTIONS. Null when empty. */
export function topEmotion(entries: readonly Labeled[]): Emotion | null {
  const counts = countEmotions(entries);
  let best: Emotion | null = null;
  for (const e of EMOTIONS) {
    if (counts[e] > 0 && (best === null || counts[e] > counts[best])) best = e;
  }
  return best;
}

function bucket(entries: readonly Labeled[], label: string, from: DayKey, to: DayKey): Bucket {
  const inside = entries.filter((e) => e.day >= from && e.day <= to);
  return { label, from, to, counts: countEmotions(inside), total: inside.length };
}

/** 7 daily buckets, Monday → Sunday, for the week containing `anyDay`. */
export function weekBuckets(entries: readonly Labeled[], anyDay: DayKey): Bucket[] {
  const monday = startOfWeek(anyDay);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    return bucket(entries, weekdayShortVi(day), day, day);
  });
}

/** Buckets of 7 days (1–7, 8–14, …) for the month containing `anyDay`. */
export function monthBuckets(entries: readonly Labeled[], anyDay: DayKey): Bucket[] {
  const first = startOfMonth(anyDay);
  const length = daysInMonth(anyDay);
  const buckets: Bucket[] = [];
  for (let start = 1; start <= length; start += 7) {
    const end = Math.min(start + 6, length);
    buckets.push(
      bucket(entries, `${start}–${end}`, addDays(first, start - 1), addDays(first, end - 1)),
    );
  }
  return buckets;
}

export function periodRange(kind: 'week' | 'month', anyDay: DayKey): { from: DayKey; to: DayKey } {
  if (kind === 'week') {
    const from = startOfWeek(anyDay);
    return { from, to: addDays(from, 6) };
  }
  const from = startOfMonth(anyDay);
  return { from, to: addDays(from, daysInMonth(anyDay) - 1) };
}

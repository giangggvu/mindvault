import { type Badge, earnedBadgeIds, newlyEarned } from '@/domain/badges';
import type { DayKey } from '@/domain/dates';
import type { Emotion } from '@/domain/emotions';
import { computeStreak, type StreakInfo } from '@/domain/streak';

import type { Db } from './database';
import { listDays } from './entries';
import { getSettings, setSetting } from './settings';

export interface Progress {
  streak: StreakInfo;
  totalEntries: number;
  earned: string[];
  /** Badges unlocked by this call (to celebrate once). */
  justEarned: Badge[];
}

/** Recompute streak and badges, persist newly earned badges, return what changed. */
export async function refreshProgress(db: Db, today: DayKey): Promise<Progress> {
  const [days, settings, total, used] = await Promise.all([
    listDays(db),
    getSettings(db),
    db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM entries'),
    db.getAllAsync<{ emotion: Emotion }>('SELECT DISTINCT emotion FROM entries'),
  ]);
  const streak = computeStreak(days, today);
  const progress = {
    totalEntries: total?.n ?? 0,
    longestStreak: streak.longest,
    emotionsUsed: new Set(used.map((r) => r.emotion)),
  };

  const justEarned = newlyEarned(settings.earnedBadges, progress);
  // Badges are kept once earned, even if entries are later deleted.
  const earned = [...new Set([...settings.earnedBadges, ...earnedBadgeIds(progress)])];
  if (justEarned.length > 0) await setSetting(db, 'earnedBadges', earned);

  return { streak, totalEntries: progress.totalEntries, earned, justEarned };
}

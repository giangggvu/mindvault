import { EMOTIONS, type Emotion } from './emotions';

export interface BadgeProgress {
  totalEntries: number;
  longestStreak: number;
  emotionsUsed: ReadonlySet<Emotion>;
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  icon: string;
  isEarned: (p: BadgeProgress) => boolean;
}

export const BADGES: readonly Badge[] = [
  {
    id: 'first-entry',
    title: 'Trang đầu tiên',
    description: 'Viết dòng nhật ký đầu tiên',
    icon: '✏️',
    isEarned: (p) => p.totalEntries >= 1,
  },
  {
    id: 'streak-3',
    title: 'Ba ngày liền',
    description: 'Viết 3 ngày liên tục',
    icon: '🔥',
    isEarned: (p) => p.longestStreak >= 3,
  },
  {
    id: 'streak-7',
    title: 'Trọn một tuần',
    description: 'Viết 7 ngày liên tục',
    icon: '🌟',
    isEarned: (p) => p.longestStreak >= 7,
  },
  {
    id: 'streak-30',
    title: 'Một tháng bền bỉ',
    description: 'Viết 30 ngày liên tục',
    icon: '🏆',
    isEarned: (p) => p.longestStreak >= 30,
  },
  {
    id: 'entries-10',
    title: 'Mười trang',
    description: 'Có 10 dòng nhật ký',
    icon: '📒',
    isEarned: (p) => p.totalEntries >= 10,
  },
  {
    id: 'entries-50',
    title: 'Cuốn sổ dày',
    description: 'Có 50 dòng nhật ký',
    icon: '📚',
    isEarned: (p) => p.totalEntries >= 50,
  },
  {
    id: 'all-emotions',
    title: 'Đủ bảy sắc màu',
    description: 'Ghi lại đủ 7 loại cảm xúc',
    icon: '🌈',
    isEarned: (p) => EMOTIONS.every((e) => p.emotionsUsed.has(e)),
  },
];

export function earnedBadgeIds(progress: BadgeProgress): string[] {
  return BADGES.filter((b) => b.isEarned(progress)).map((b) => b.id);
}

/** Badges earned now that were not earned before (in BADGES order). */
export function newlyEarned(previous: readonly string[], progress: BadgeProgress): Badge[] {
  const before = new Set(previous);
  return BADGES.filter((b) => !before.has(b.id) && b.isEarned(progress));
}

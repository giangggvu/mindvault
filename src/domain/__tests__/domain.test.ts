import { earnedBadgeIds, newlyEarned } from '../badges';
import { addDays, formatDayVi, startOfWeek, toDayKey } from '../dates';
import { EMOTIONS, type Emotion } from '../emotions';
import { countEmotions, monthBuckets, periodRange, topEmotion, weekBuckets } from '../stats';
import { computeStreak } from '../streak';

describe('dates', () => {
  test('day keys use local time', () => {
    expect(toDayKey(new Date(2026, 10, 27, 23, 59))).toBe('2026-11-27');
  });

  test('addDays crosses months and years', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  test('weeks start on Monday', () => {
    expect(startOfWeek('2026-11-27')).toBe('2026-11-23'); // Fri -> Mon
    expect(startOfWeek('2026-11-29')).toBe('2026-11-23'); // Sun -> Mon
    expect(startOfWeek('2026-11-23')).toBe('2026-11-23');
  });

  test('formats Vietnamese day names', () => {
    expect(formatDayVi('2026-11-27')).toBe('Thứ Sáu, 27/11/2026');
    expect(formatDayVi('2026-11-29')).toBe('Chủ nhật, 29/11/2026');
  });
});

describe('streak', () => {
  const today = '2026-11-27';

  test('counts consecutive days ending today', () => {
    const s = computeStreak(['2026-11-25', '2026-11-26', '2026-11-27'], today);
    expect(s).toEqual({ current: 3, longest: 3, wroteToday: true });
  });

  test('stays alive if today is not written yet', () => {
    expect(computeStreak(['2026-11-25', '2026-11-26'], today).current).toBe(2);
  });

  test('breaks after a missed day, but longest is remembered', () => {
    const s = computeStreak(
      ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-25'],
      today,
    );
    expect(s.current).toBe(0);
    expect(s.longest).toBe(4);
  });

  test('empty', () => {
    expect(computeStreak([], today)).toEqual({ current: 0, longest: 0, wroteToday: false });
  });
});

describe('badges', () => {
  const progress = (total: number, longest: number, used: Emotion[] = []) => ({
    totalEntries: total,
    longestStreak: longest,
    emotionsUsed: new Set(used),
  });

  test('first entry', () => {
    expect(earnedBadgeIds(progress(1, 1))).toEqual(['first-entry']);
  });

  test('newly earned excludes ones already earned', () => {
    const fresh = newlyEarned(['first-entry'], progress(10, 3));
    expect(fresh.map((b) => b.id)).toEqual(['streak-3', 'entries-10']);
  });

  test('all seven emotions', () => {
    expect(earnedBadgeIds(progress(7, 1, [...EMOTIONS]))).toContain('all-emotions');
    expect(earnedBadgeIds(progress(6, 1, EMOTIONS.slice(0, 6)))).not.toContain('all-emotions');
  });
});

describe('stats', () => {
  const entries = [
    { day: '2026-11-23', emotion: 'enjoyment' as const },
    { day: '2026-11-23', emotion: 'sadness' as const },
    { day: '2026-11-25', emotion: 'enjoyment' as const },
    { day: '2026-11-30', emotion: 'fear' as const },
    { day: '2026-11-08', emotion: 'anger' as const },
  ];

  test('counts and top emotion', () => {
    expect(countEmotions(entries).enjoyment).toBe(2);
    expect(topEmotion(entries)).toBe('enjoyment');
    expect(topEmotion([])).toBeNull();
  });

  test('ties go to the first emotion in the list', () => {
    expect(
      topEmotion([
        { day: 'x', emotion: 'fear' },
        { day: 'x', emotion: 'sadness' },
      ]),
    ).toBe('sadness');
  });

  test('week buckets: Mon..Sun', () => {
    const week = weekBuckets(entries, '2026-11-27');
    expect(week.map((b) => b.label)).toEqual(['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']);
    expect(week[0]?.total).toBe(2);
    expect(week[2]?.counts.enjoyment).toBe(1);
    expect(week.reduce((n, b) => n + b.total, 0)).toBe(3);
  });

  test('month buckets of 7 days', () => {
    const month = monthBuckets(entries, '2026-11-15');
    expect(month.map((b) => b.label)).toEqual(['1–7', '8–14', '15–21', '22–28', '29–30']);
    expect(month[1]?.counts.anger).toBe(1);
    expect(month[4]?.counts.fear).toBe(1);
  });

  test('period ranges', () => {
    expect(periodRange('week', '2026-11-27')).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    expect(periodRange('month', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });
});

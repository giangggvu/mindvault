import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { Card, Screen } from '@/components/ui';
import { listEntries } from '@/db/entries';
import { type Progress, refreshProgress } from '@/db/progress';
import { BADGES } from '@/domain/badges';
import { addDays, fromDayKey, toDayKey } from '@/domain/dates';
import { EMOTION_INFO, EMOTIONS } from '@/domain/emotions';
import {
  type Bucket,
  countEmotions,
  monthBuckets,
  periodRange,
  topEmotion,
  weekBuckets,
} from '@/domain/stats';
import type { Entry } from '@/domain/types';
import { colors, font, radius, spacing } from '@/theme';

type Period = 'week' | 'month';

function shiftPeriod(anchor: string, period: Period, step: number): string {
  if (period === 'week') return addDays(anchor, 7 * step);
  const d = fromDayKey(anchor);
  return toDayKey(new Date(d.getFullYear(), d.getMonth() + step, 1));
}

function periodTitle(period: Period, anchor: string): string {
  const { from, to } = periodRange(period, anchor);
  if (period === 'month') return `Tháng ${Number(from.slice(5, 7))}/${from.slice(0, 4)}`;
  const f = (k: string) => `${k.slice(8, 10)}/${k.slice(5, 7)}`;
  return `${f(from)} – ${f(to)}`;
}

export default function StatsScreen() {
  const db = useSQLiteContext();
  const today = toDayKey(new Date());
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(today);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);

  useFocusEffect(
    useCallback(() => {
      const { from, to } = periodRange(period, anchor);
      listEntries(db, { from, to }).then(setEntries);
      refreshProgress(db, toDayKey(new Date())).then(setProgress);
    }, [db, period, anchor]),
  );

  const buckets = useMemo(
    () => (period === 'week' ? weekBuckets(entries, anchor) : monthBuckets(entries, anchor)),
    [entries, period, anchor],
  );
  const counts = countEmotions(entries);
  const top = topEmotion(entries);

  return (
    <Screen title="Thống kê">
      <View style={styles.segment}>
        {(['week', 'month'] as const).map((p) => (
          <Pressable
            key={p}
            accessibilityRole="button"
            accessibilityState={{ selected: period === p }}
            onPress={() => {
              setPeriod(p);
              setAnchor(today);
            }}
            style={[styles.segmentItem, period === p && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, period === p && styles.segmentTextActive]}>
              {p === 'week' ? 'Tuần' : 'Tháng'}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.nav}>
        <Pressable
          accessibilityLabel="Kỳ trước"
          onPress={() => setAnchor(shiftPeriod(anchor, period, -1))}
        >
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Text style={font.heading}>{periodTitle(period, anchor)}</Text>
        <Pressable
          accessibilityLabel="Kỳ sau"
          onPress={() => setAnchor(shiftPeriod(anchor, period, 1))}
        >
          <Text style={styles.arrow}>›</Text>
        </Pressable>
      </View>

      <Card>
        <Text style={font.heading}>Cảm xúc theo {period === 'week' ? 'ngày' : 'tuần'}</Text>
        {entries.length === 0 ? (
          <Text style={font.small}>Chưa có dòng nhật ký nào trong khoảng này.</Text>
        ) : (
          <MoodChart buckets={buckets} />
        )}
        <View style={styles.legend}>
          {EMOTIONS.filter((e) => counts[e] > 0).map((e) => (
            <Text key={e} style={font.small}>
              <Text style={{ color: EMOTION_INFO[e].color }}>●</Text> {EMOTION_INFO[e].label}{' '}
              {counts[e]}
            </Text>
          ))}
        </View>
      </Card>

      <View style={styles.tiles}>
        <Card style={styles.tile}>
          <Text style={font.small}>Hay gặp nhất</Text>
          <Text style={styles.tileValue}>
            {top ? `${EMOTION_INFO[top].emoji} ${EMOTION_INFO[top].label}` : '—'}
          </Text>
        </Card>
        <Card style={styles.tile}>
          <Text style={font.small}>Chuỗi hiện tại</Text>
          <Text style={styles.tileValue}>🔥 {progress?.streak.current ?? 0} ngày</Text>
          <Text style={font.small}>Dài nhất: {progress?.streak.longest ?? 0} ngày</Text>
        </Card>
      </View>

      <Card>
        <Text style={font.heading}>Huy hiệu</Text>
        <View style={styles.badges}>
          {BADGES.map((b) => {
            const earned = progress?.earned.includes(b.id) ?? false;
            return (
              <View
                key={b.id}
                style={[styles.badge, !earned && styles.badgeLocked]}
                accessibilityLabel={`${b.title}: ${earned ? 'đã đạt' : 'chưa đạt'}. ${b.description}`}
              >
                <Text style={styles.badgeIcon}>{earned ? b.icon : '🔒'}</Text>
                <Text style={styles.badgeTitle}>{b.title}</Text>
                <Text style={styles.badgeDesc}>{b.description}</Text>
              </View>
            );
          })}
        </View>
      </Card>
    </Screen>
  );
}

function MoodChart({ buckets }: { buckets: Bucket[] }) {
  const { width } = useWindowDimensions();
  const chartWidth = width - spacing.lg * 4 - 30;
  const barWidth = Math.min(28, chartWidth / buckets.length / 1.8);
  const max = Math.max(1, ...buckets.map((b) => b.total));
  const stackData = buckets.map((b) => ({
    label: b.label,
    stacks:
      b.total === 0
        ? [{ value: 0, color: 'transparent' }]
        : EMOTIONS.filter((e) => b.counts[e] > 0).map((e) => ({
            value: b.counts[e],
            color: EMOTION_INFO[e].color,
          })),
  }));

  return (
    <BarChart
      stackData={stackData}
      width={chartWidth}
      height={160}
      barWidth={barWidth}
      spacing={(chartWidth - barWidth * buckets.length) / (buckets.length + 1)}
      initialSpacing={barWidth / 2}
      maxValue={max}
      noOfSections={Math.min(max, 4)}
      stepValue={Math.max(1, Math.ceil(max / 4))}
      barBorderRadius={4}
      hideRules
      disableScroll
      yAxisThickness={0}
      xAxisThickness={1}
      xAxisColor={colors.border}
      yAxisTextStyle={font.small}
      xAxisLabelTextStyle={font.small}
    />
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    padding: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  segmentActive: { backgroundColor: colors.surface },
  segmentText: { color: colors.primary, fontWeight: '500' },
  segmentTextActive: { fontWeight: '700' },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  arrow: { fontSize: 30, color: colors.primary, paddingHorizontal: spacing.md },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tiles: { flexDirection: 'row', gap: spacing.md },
  tile: { flex: 1 },
  tileValue: { fontSize: 20, fontWeight: '700', color: colors.text },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  badge: {
    width: '31%',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    gap: 2,
  },
  badgeLocked: { backgroundColor: colors.border, opacity: 0.7 },
  badgeIcon: { fontSize: 26 },
  badgeTitle: { fontSize: 12, fontWeight: '600', color: colors.text, textAlign: 'center' },
  badgeDesc: { fontSize: 10, color: colors.muted, textAlign: 'center' },
});

import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Modal, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmotionChip, EmotionPicker } from '@/components/EmotionPicker';
import { Button } from '@/components/ui';
import { deleteEntry, listEntries, updateEmotion } from '@/db/entries';
import { formatDayVi, formatTime } from '@/domain/dates';
import { EMOTION_INFO, type Emotion } from '@/domain/emotions';
import type { Entry } from '@/domain/types';
import { colors, font, radius, spacing } from '@/theme';

export default function HistoryScreen() {
  const db = useSQLiteContext();
  const [filter, setFilter] = useState<Emotion | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [editing, setEditing] = useState<Entry | null>(null);

  const reload = useCallback(() => {
    listEntries(db, { emotion: filter }).then(setEntries);
  }, [db, filter]);

  useFocusEffect(reload);

  const sections = useMemo(() => {
    const byDay = new Map<string, Entry[]>();
    for (const e of entries) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
    return [...byDay].map(([day, data]) => ({ title: formatDayVi(day), data }));
  }, [entries]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <SectionList
        sections={sections}
        keyExtractor={(e) => String(e.id)}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={font.title} accessibilityRole="header">
              Lịch sử
            </Text>
            <EmotionPicker value={filter} onChange={setFilter} includeAll />
          </View>
        }
        renderSectionHeader={({ section }) => <Text style={styles.day}>{section.title}</Text>}
        renderItem={({ item }) => <EntryRow entry={item} onPress={() => setEditing(item)} />}
        ListEmptyComponent={
          <Text style={[font.body, styles.empty]}>
            {filter
              ? `Chưa có dòng nào mang cảm xúc "${EMOTION_INFO[filter].label}".`
              : 'Chưa có dòng nhật ký nào. Hãy viết dòng đầu tiên nhé!'}
          </Text>
        }
      />
      <EditEntryModal
        entry={editing}
        onClose={() => setEditing(null)}
        onChange={async (emotion) => {
          if (!editing) return;
          await updateEmotion(db, editing.id, emotion);
          setEditing(null);
          reload();
        }}
        onDelete={async () => {
          if (!editing) return;
          await deleteEntry(db, editing.id);
          setEditing(null);
          reload();
        }}
      />
    </SafeAreaView>
  );
}

function EntryRow({ entry, onPress }: { entry: Entry; onPress: () => void }) {
  const corrected = entry.predicted !== null && entry.predicted !== entry.emotion;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Sửa cảm xúc hoặc xoá dòng này"
      onPress={onPress}
      style={[styles.row, { borderLeftColor: EMOTION_INFO[entry.emotion].color }]}
    >
      <View style={styles.rowTop}>
        <EmotionChip emotion={entry.emotion} compact />
        <Text style={font.small}>
          {formatTime(entry.createdAt)}
          {corrected ? ' · đã sửa nhãn' : ''}
        </Text>
      </View>
      <Text style={font.body} numberOfLines={4}>
        {entry.text}
      </Text>
    </Pressable>
  );
}

function EditEntryModal({
  entry,
  onClose,
  onChange,
  onDelete,
}: {
  entry: Entry | null;
  onClose: () => void;
  onChange: (emotion: Emotion) => void;
  onDelete: () => void;
}) {
  return (
    <Modal visible={!!entry} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Đóng" />
      {entry && (
        <View style={styles.sheet}>
          <Text style={font.heading}>Sửa cảm xúc</Text>
          <Text style={font.body} numberOfLines={3}>
            {entry.text}
          </Text>
          {entry.predicted && (
            <Text style={font.small}>
              Mô hình gợi ý: {EMOTION_INFO[entry.predicted].label}
              {entry.confidence !== null ? ` (${Math.round(entry.confidence * 100)}%)` : ''}
            </Text>
          )}
          <EmotionPicker value={entry.emotion} onChange={(e) => e && onChange(e)} />
          <Button
            label="Xoá dòng này"
            variant="danger"
            onPress={() =>
              Alert.alert('Xoá dòng nhật ký?', 'Không khôi phục lại được.', [
                { text: 'Huỷ', style: 'cancel' },
                { text: 'Xoá', style: 'destructive', onPress: onDelete },
              ])
            }
          />
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xl * 2 },
  header: { gap: spacing.md, marginTop: spacing.sm, marginBottom: spacing.sm },
  day: { ...font.heading, marginTop: spacing.md, backgroundColor: colors.background },
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    padding: spacing.md,
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  empty: { color: colors.muted, textAlign: 'center', marginTop: spacing.xl },
  backdrop: { flex: 1, backgroundColor: 'rgba(20, 16, 30, 0.35)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
});

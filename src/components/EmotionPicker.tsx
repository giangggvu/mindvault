import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EMOTION_INFO, EMOTIONS, type Emotion } from '@/domain/emotions';
import { colors, radius, spacing } from '@/theme';

export function EmotionChip({
  emotion,
  selected = false,
  onPress,
  compact = false,
}: {
  emotion: Emotion;
  selected?: boolean;
  onPress?: () => void;
  compact?: boolean;
}) {
  const info = EMOTION_INFO[emotion];
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected }}
      accessibilityLabel={info.label}
      onPress={onPress}
      disabled={!onPress}
      style={[
        styles.chip,
        compact && styles.compact,
        { borderColor: info.color },
        selected && { backgroundColor: info.color },
      ]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {info.emoji} {info.label}
      </Text>
    </Pressable>
  );
}

export function EmotionPicker({
  value,
  onChange,
  includeAll = false,
}: {
  value: Emotion | null;
  onChange: (emotion: Emotion | null) => void;
  /** Adds a "Tất cả" chip that maps to null (used as a filter). */
  includeAll?: boolean;
}) {
  return (
    <View style={styles.row}>
      {includeAll && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: value === null }}
          onPress={() => onChange(null)}
          style={[styles.chip, styles.allChip, value === null && styles.allChipSelected]}
        >
          <Text style={[styles.chipText, value === null && styles.chipTextSelected]}>Tất cả</Text>
        </Pressable>
      )}
      {EMOTIONS.map((e) => (
        <EmotionChip key={e} emotion={e} selected={value === e} onPress={() => onChange(e)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    backgroundColor: colors.surface,
  },
  compact: { paddingHorizontal: spacing.sm, paddingVertical: 2 },
  chipText: { fontSize: 14, color: colors.text },
  chipTextSelected: { color: '#fff', fontWeight: '600' },
  allChip: { borderColor: colors.primary },
  allChipSelected: { backgroundColor: colors.primary },
});

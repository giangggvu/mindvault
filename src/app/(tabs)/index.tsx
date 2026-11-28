import { Link, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { BadgeModal } from '@/components/BadgeModal';
import { EmotionPicker } from '@/components/EmotionPicker';
import { Button, Card, Screen } from '@/components/ui';
import { addEntry } from '@/db/entries';
import { refreshProgress } from '@/db/progress';
import type { Badge } from '@/domain/badges';
import { toDayKey } from '@/domain/dates';
import { EMOTION_INFO, EMOTIONS, type Emotion } from '@/domain/emotions';
import type { Prediction } from '@/model/classifier';
import { useClassifier } from '@/model/ClassifierContext';
import { colors, font, radius, spacing } from '@/theme';

const LOW_CONFIDENCE = 0.4;

export default function WriteScreen() {
  const db = useSQLiteContext();
  const classifier = useClassifier();
  const [text, setText] = useState('');
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [streak, setStreak] = useState(0);
  const [badges, setBadges] = useState<Badge[]>([]);

  useFocusEffect(
    useCallback(() => {
      refreshProgress(db, toDayKey(new Date())).then((p) => setStreak(p.streak.current));
    }, [db]),
  );

  const canAnalyze = text.trim().length > 0 && classifier.status === 'ready' && !busy;

  async function analyze() {
    if (classifier.status !== 'ready') return;
    setBusy(true);
    setSaved(false);
    try {
      setPrediction(await classifier.predict(text));
      setChoosing(false);
    } finally {
      setBusy(false);
    }
  }

  async function save(emotion: Emotion) {
    setBusy(true);
    try {
      const now = new Date();
      await addEntry(db, {
        createdAt: now.toISOString(),
        day: toDayKey(now),
        text: text.trim(),
        predicted: prediction?.emotion ?? null,
        confidence: prediction?.confidence ?? null,
        emotion,
      });
      const progress = await refreshProgress(db, toDayKey(now));
      setStreak(progress.streak.current);
      setBadges(progress.justEarned);
      setText('');
      setPrediction(null);
      setChoosing(false);
      setSaved(true);
    } finally {
      setBusy(false);
    }
  }

  const modelFailed = classifier.status === 'error';
  const showPicker = choosing || (modelFailed && text.trim().length > 0);

  return (
    <Screen title="Hôm nay thế nào?">
      {streak > 0 && <Text style={styles.streak}>🔥 Chuỗi {streak} ngày viết liên tục</Text>}

      <TextInput
        accessibilityLabel="Nội dung nhật ký"
        style={styles.input}
        multiline
        placeholder="Viết vài dòng về ngày hôm nay…"
        placeholderTextColor={colors.muted}
        value={text}
        onChangeText={(t) => {
          setText(t);
          setPrediction(null);
          setSaved(false);
        }}
        textAlignVertical="top"
      />

      {saved && <Text style={styles.saved}>Đã lưu vào nhật ký ✓</Text>}

      {classifier.status === 'loading' && <Text style={font.small}>Đang tải mô hình…</Text>}
      {modelFailed && (
        <Text style={font.small}>
          Không tải được mô hình nhận diện. Bạn vẫn có thể tự chọn cảm xúc bên dưới. (
          {classifier.message})
        </Text>
      )}

      {!prediction && !modelFailed && (
        <Button label="Nhận diện cảm xúc" onPress={analyze} disabled={!canAnalyze} loading={busy} />
      )}

      {prediction && !choosing && (
        <SuggestionCard
          prediction={prediction}
          busy={busy}
          onConfirm={() => save(prediction.emotion)}
          onChooseOther={() => setChoosing(true)}
        />
      )}

      {showPicker && (
        <Card>
          <Text style={font.heading}>Bạn đang cảm thấy…</Text>
          <EmotionPicker value={null} onChange={(e) => e && save(e)} />
        </Card>
      )}

      <Link href="/support" style={styles.support}>
        Khi cần hỗ trợ →
      </Link>

      <BadgeModal badges={badges} onClose={() => setBadges([])} />
    </Screen>
  );
}

function SuggestionCard({
  prediction,
  busy,
  onConfirm,
  onChooseOther,
}: {
  prediction: Prediction;
  busy: boolean;
  onConfirm: () => void;
  onChooseOther: () => void;
}) {
  const info = EMOTION_INFO[prediction.emotion];
  const percent = Math.round(prediction.confidence * 100);
  const top3 = [...EMOTIONS]
    .sort((a, b) => prediction.probabilities[b] - prediction.probabilities[a])
    .slice(0, 3);

  return (
    <Card>
      <Text style={font.small}>Có vẻ bạn đang thấy</Text>
      <Text style={[styles.suggestion, { color: info.color }]}>
        {info.emoji} {info.label}
      </Text>
      <Text style={font.small}>Độ tin cậy {percent}%</Text>
      {prediction.confidence < LOW_CONFIDENCE && (
        <Text style={font.body}>Mình chưa chắc lắm, bạn kiểm tra giúp nhé.</Text>
      )}
      <View style={styles.bars}>
        {top3.map((e) => (
          <View key={e} style={styles.barRow}>
            <Text style={styles.barLabel}>{EMOTION_INFO[e].label}</Text>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  {
                    width: `${Math.round(prediction.probabilities[e] * 100)}%`,
                    backgroundColor: EMOTION_INFO[e].color,
                  },
                ]}
              />
            </View>
          </View>
        ))}
      </View>
      <View style={styles.actions}>
        <View style={styles.flex}>
          <Button label="Đúng" onPress={onConfirm} loading={busy} />
        </View>
        <View style={styles.flex}>
          <Button label="Chọn khác" variant="secondary" onPress={onChooseOther} disabled={busy} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  streak: { ...font.heading, color: '#D9822B' },
  input: {
    minHeight: 200,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    ...font.body,
    fontSize: 17,
    lineHeight: 26,
  },
  saved: { color: '#2F8F5B', fontWeight: '600' },
  suggestion: { fontSize: 28, fontWeight: '700' },
  bars: { gap: spacing.xs, marginTop: spacing.xs },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barLabel: { width: 84, ...font.small },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  barFill: { height: 8, borderRadius: radius.pill },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  flex: { flex: 1 },
  support: { ...font.small, color: colors.primary, textAlign: 'center', marginTop: spacing.md },
});

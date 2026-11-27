import LottieView from 'lottie-react-native';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Badge } from '@/domain/badges';
import { colors, font, radius, spacing } from '@/theme';

import badgeAnimation from '../../assets/lottie/badge.json';

export function BadgeModal({ badges, onClose }: { badges: Badge[]; onClose: () => void }) {
  const badge = badges[0];
  return (
    <Modal visible={!!badge} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {badge && (
          <View style={styles.card}>
            <LottieView source={badgeAnimation} autoPlay loop={false} style={styles.animation} />
            <Text style={styles.icon}>{badge.icon}</Text>
            <Text style={font.small}>Huy hiệu mới</Text>
            <Text style={styles.title}>{badge.title}</Text>
            <Text style={[font.body, styles.center]}>{badge.description}</Text>
            {badges.length > 1 && (
              <Text style={font.small}>và {badges.length - 1} huy hiệu khác</Text>
            )}
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.button}>
              <Text style={styles.buttonText}>Tuyệt!</Text>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 16, 30, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
  },
  animation: { width: 160, height: 160, marginBottom: -40 },
  icon: { fontSize: 36 },
  title: { ...font.title, textAlign: 'center' },
  center: { textAlign: 'center' },
  button: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});

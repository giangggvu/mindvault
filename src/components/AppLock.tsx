import * as LocalAuthentication from 'expo-local-authentication';
import { useSQLiteContext } from 'expo-sqlite';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';

import { getSettings } from '@/db/settings';
import { colors, font, spacing } from '@/theme';

import { Button } from './ui';

export async function authenticate(promptMessage: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'Huỷ',
    fallbackLabel: 'Dùng mật khẩu máy',
  });
  return result.success;
}

/** Biometric/passcode check whenever the app opens or returns from the background. */
export function AppLock({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [state, setState] = useState<'checking' | 'locked' | 'open'>('checking');
  const [error, setError] = useState<string | null>(null);
  const lockEnabled = useRef(false);

  const unlock = useCallback(async () => {
    setError(null);
    const ok = await authenticate('Mở khoá MindVault');
    if (ok) setState('open');
    else setError('Chưa mở khoá được. Thử lại nhé.');
  }, []);

  useEffect(() => {
    getSettings(db).then((s) => {
      lockEnabled.current = s.lockEnabled;
      if (s.lockEnabled) {
        setState('locked');
        void unlock();
      } else {
        setState('open');
      }
    });
  }, [db, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', async (next) => {
      if (next !== 'background') return;
      const s = await getSettings(db);
      lockEnabled.current = s.lockEnabled;
      if (s.lockEnabled) setState('locked');
    });
    return () => sub.remove();
  }, [db]);

  if (state === 'open') return <>{children}</>;

  return (
    <View style={styles.container}>
      {state === 'checking' ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <>
          <Text style={styles.lock}>🔒</Text>
          <Text style={font.title}>Nhật ký đang khoá</Text>
          <Text style={[font.body, styles.center]}>
            Dùng vân tay, Face ID hoặc mật khẩu máy để mở.
          </Text>
          {error && <Text style={styles.error}>{error}</Text>}
          <Button label="Mở khoá" onPress={() => void unlock()} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  lock: { fontSize: 48 },
  center: { textAlign: 'center' },
  error: { color: colors.danger },
});

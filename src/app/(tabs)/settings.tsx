import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import * as LocalAuthentication from 'expo-local-authentication';
import { Link, useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';

import { authenticate } from '@/components/AppLock';
import { Button, Card, Screen } from '@/components/ui';
import { deleteAllData, listEntries } from '@/db/entries';
import { buildExport, exportFileName } from '@/db/exportJson';
import { getSettings, setSetting } from '@/db/settings';
import { colors, font, spacing } from '@/theme';

import manifest from '../../../assets/model/manifest.json';

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const [lockEnabled, setLockEnabled] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getSettings(db).then((s) => setLockEnabled(s.lockEnabled));
    }, [db]),
  );

  async function toggleLock(next: boolean) {
    setMessage(null);
    if (next) {
      const [hardware, enrolled] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
      ]);
      if (!hardware || !enrolled) {
        setMessage('Máy chưa cài vân tay hoặc Face ID. Hãy cài trong phần Cài đặt của điện thoại.');
        return;
      }
    }
    // Confirm it's really the owner before turning the lock on or off.
    if (!(await authenticate(next ? 'Bật khoá ứng dụng' : 'Tắt khoá ứng dụng'))) return;
    await setSetting(db, 'lockEnabled', next);
    setLockEnabled(next);
  }

  async function exportDiary() {
    setMessage(null);
    const entries = await listEntries(db);
    const file = new File(Paths.cache, exportFileName());
    file.create({ overwrite: true });
    await file.write(JSON.stringify(buildExport(entries), null, 2));
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Lưu nhật ký',
      });
    } else {
      setMessage(`Đã xuất ${entries.length} dòng ra ${file.uri}`);
    }
  }

  function confirmDeleteAll() {
    Alert.alert(
      'Xoá toàn bộ dữ liệu?',
      'Tất cả nhật ký, huy hiệu và cài đặt sẽ bị xoá vĩnh viễn khỏi máy này. Nên xuất file JSON trước nếu muốn giữ lại.',
      [
        { text: 'Huỷ', style: 'cancel' },
        {
          text: 'Xoá hết',
          style: 'destructive',
          onPress: async () => {
            await deleteAllData(db);
            setLockEnabled(false);
            setMessage('Đã xoá toàn bộ dữ liệu.');
          },
        },
      ],
    );
  }

  return (
    <Screen title="Cài đặt">
      <Card>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={font.heading}>Khoá ứng dụng</Text>
            <Text style={font.small}>Mở bằng vân tay, Face ID hoặc mật khẩu máy</Text>
          </View>
          <Switch
            accessibilityLabel="Khoá ứng dụng"
            value={lockEnabled}
            onValueChange={(v) => void toggleLock(v)}
            trackColor={{ true: colors.primary }}
          />
        </View>
      </Card>

      <Card>
        <Text style={font.heading}>Dữ liệu của bạn</Text>
        <Text style={font.small}>
          Nhật ký chỉ nằm trên điện thoại này. Không có tài khoản, không có máy chủ, mô hình chạy
          ngay trên máy.
        </Text>
        <Button label="Xuất nhật ký ra file JSON" variant="secondary" onPress={exportDiary} />
        <Button label="Xoá toàn bộ dữ liệu" variant="danger" onPress={confirmDeleteAll} />
      </Card>

      {message && <Text style={font.body}>{message}</Text>}

      <Card>
        <Link href="/support" style={styles.link}>
          Khi cần hỗ trợ →
        </Link>
      </Card>

      <Text style={[font.small, styles.about]}>
        MindVault {Constants.expoConfig?.version ?? ''} · mô hình {manifest.modelVersion} ·{' '}
        {manifest.dataset}
        {'\n'}© Vũ Hương Giang · MIT License
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  link: { ...font.heading, color: colors.primary },
  about: { textAlign: 'center' },
});

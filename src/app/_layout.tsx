import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { AppLock } from '@/components/AppLock';
import { DATABASE_NAME, migrate } from '@/db/database';
import { ClassifierProvider } from '@/model/ClassifierContext';
import { loadClassifier } from '@/model/loadClassifier';
import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrate}>
      <ClassifierProvider load={loadClassifier}>
        <StatusBar style="dark" />
        <AppLock>
          <Stack
            screenOptions={{
              headerShadowVisible: false,
              headerStyle: { backgroundColor: colors.background },
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="support"
              options={{ title: 'Khi cần hỗ trợ', presentation: 'modal' }}
            />
          </Stack>
        </AppLock>
      </ClassifierProvider>
    </SQLiteProvider>
  );
}

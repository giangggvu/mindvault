import { Tabs } from 'expo-router';
import { Text } from 'react-native';

import { colors } from '@/theme';

const icon = (glyph: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Viết', tabBarIcon: icon('✍️') }} />
      <Tabs.Screen name="history" options={{ title: 'Lịch sử', tabBarIcon: icon('📖') }} />
      <Tabs.Screen name="stats" options={{ title: 'Thống kê', tabBarIcon: icon('📊') }} />
      <Tabs.Screen name="settings" options={{ title: 'Cài đặt', tabBarIcon: icon('⚙️') }} />
    </Tabs>
  );
}

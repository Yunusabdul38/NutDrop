import { Redirect, Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useAppStore } from '../../state/app-store';
import { colors } from '../../theme';

function TabIcon({ glyph, focused }: { glyph: string; focused: boolean }) {
  return <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.5 }}>{glyph}</Text>;
}

const icon = (glyph: string) =>
  function TabBarIcon({ focused }: { focused: boolean }) {
    return <TabIcon glyph={glyph} focused={focused} />;
  };

export default function TabsLayout() {
  const status = useAppStore((s) => s.status);
  if (status !== 'ready') return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
        tabBarLabelStyle: { fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.cream },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: icon('🏠') }} />
      <Tabs.Screen name="gifts" options={{ title: 'My Gifts', tabBarIcon: icon('🎁') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('⚙️') }} />
    </Tabs>
  );
}

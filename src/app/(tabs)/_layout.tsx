import { Redirect, Tabs } from 'expo-router';
import { Gift, HandCoins, House, Settings2, type LucideIcon } from 'lucide-react-native';
import type { ColorValue } from 'react-native';
import { useAppStore } from '../../state/app-store';
import { colors, fonts } from '../../theme';

const icon = (Icon: LucideIcon) =>
  function TabBarIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Icon size={22} color={color as string} strokeWidth={focused ? 2.2 : 1.8} />;
  };

export default function TabsLayout() {
  const status = useAppStore((s) => s.status);
  if (status !== 'ready') return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.paper,
          borderTopColor: colors.line,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: { fontFamily: fonts.sansSemibold, fontSize: 11.5, letterSpacing: 0.2 },
        sceneStyle: { backgroundColor: colors.paper },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: icon(House) }} />
      <Tabs.Screen name="gifts" options={{ title: 'Gifts', tabBarIcon: icon(Gift) }} />
      <Tabs.Screen name="fundraisers" options={{ title: 'Fundraisers', tabBarIcon: icon(HandCoins) }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon(Settings2) }} />
    </Tabs>
  );
}

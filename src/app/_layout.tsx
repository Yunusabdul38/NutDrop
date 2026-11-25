import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAppStore } from '../state/app-store';
import { colors } from '../theme';

export default function RootLayout() {
  const boot = useAppStore((s) => s.boot);
  useEffect(() => {
    void boot();
  }, [boot]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.cream }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.cream },
            headerStyle: { backgroundColor: colors.cream },
            headerShadowVisible: false,
            headerTintColor: colors.ink,
            headerTitleStyle: { fontWeight: '700' },
            headerBackButtonDisplayMode: 'minimal',
          }}
        >
          <Stack.Screen name="send" options={{ presentation: 'modal' }} />
          <Stack.Screen name="topup" options={{ presentation: 'modal', headerShown: true, title: 'Add sats' }} />
          <Stack.Screen name="sent/[id]" options={{ headerShown: true, title: 'Your gift' }} />
          <Stack.Screen name="backup" options={{ headerShown: true, title: 'Recovery phrase' }} />
          <Stack.Screen name="restore" options={{ headerShown: true, title: 'Restore wallet' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

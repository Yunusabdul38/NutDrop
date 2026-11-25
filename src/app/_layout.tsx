import { InstrumentSerif_400Regular, InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAppStore } from '../state/app-store';
import { colors, fonts } from '../theme';

export default function RootLayout() {
  const boot = useAppStore((s) => s.boot);
  const [fontsLoaded] = useFonts({
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  useEffect(() => {
    void boot();
  }, [boot]);

  // Fonts are bundled, so this is a single frame or two of paper colour.
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.paper }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.paper }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.paper },
            headerStyle: { backgroundColor: colors.paper },
            headerShadowVisible: false,
            headerTintColor: colors.ink,
            headerTitleStyle: { fontFamily: fonts.sansSemibold, fontSize: 16 },
            headerBackButtonDisplayMode: 'minimal',
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="send" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="topup" options={{ presentation: 'modal', headerShown: true, title: 'Add sats' }} />
          <Stack.Screen name="sent/[id]" options={{ headerShown: true, title: '' }} />
          <Stack.Screen name="backup" options={{ headerShown: true, title: '' }} />
          <Stack.Screen name="restore" options={{ headerShown: true, title: '' }} />
          <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
          <Stack.Screen name="gift/[id]" options={{ animation: 'fade' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

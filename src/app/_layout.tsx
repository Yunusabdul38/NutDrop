import { DMSerifDisplay_400Regular, DMSerifDisplay_400Regular_Italic } from '@expo-google-fonts/dm-serif-display';
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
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
    DMSerifDisplay_400Regular,
    DMSerifDisplay_400Regular_Italic,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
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
          <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="fundraiser/new" options={{ headerShown: true, title: '' }} />
          <Stack.Screen name="fundraiser/[id]" options={{ headerShown: true, title: '' }} />
          <Stack.Screen name="fund/[id]/index" options={{ headerShown: true, title: '' }} />
          <Stack.Screen name="fund/[id]/donate" options={{ headerShown: true, title: '' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

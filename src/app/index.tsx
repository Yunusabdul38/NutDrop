import { Redirect, router } from 'expo-router';
import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAppStore } from '../state/app-store';
import { colors, fonts, space, type } from '../theme';

let devRedirected = false;

/** Boot gate: decides between onboarding and the home screen. */
export default function Index() {
  const { status, error, boot } = useAppStore();

  // Dev-only: start Metro with EXPO_PUBLIC_DEV_AUTORUN_SELFTEST=1 | app | tour | openurl to
  // jump straight into an on-device check (avoids iOS deep-link prompts).
  // Navigate once, from an effect: a render-time <Redirect> re-fires on every
  // status change and can start duplicate runs or hijack navigation.
  const autorun = __DEV__ ? process.env.EXPO_PUBLIC_DEV_AUTORUN_SELFTEST : undefined;
  useEffect(() => {
    if (!autorun || devRedirected) return;
    devRedirected = true;
    if (autorun === 'openurl') {
      // Exercise the real OS deep-link path (iOS doesn't prompt when an app opens its own scheme).
      const url = process.env.EXPO_PUBLIC_DEV_OPEN_URL;
      if (url) setTimeout(() => void Linking.openURL(url), 1500);
      return;
    }
    router.replace(
      autorun === 'app'
        ? '/dev/cashu-check?autorun=1&suite=app'
        : autorun === 'tour'
          ? '/dev/tour'
          : '/dev/cashu-check?autorun=1',
    );
  }, [autorun]);
  // Blank only until the one-time dev redirect; afterwards behave like the normal boot gate
  // (returning null forever left a blank screen when the app was reopened or navigated back).
  if (autorun && autorun !== 'openurl' && !devRedirected) return null;

  if (status === 'no_wallet') return <Redirect href="/welcome" />;
  if (status === 'ready') return <Redirect href="/home" />;

  return (
    <View style={styles.center}>
      <Text style={styles.brand}>NutDrop</Text>
      <Text style={type.caption}>Give money a little more meaning.</Text>
      {status === 'error' ? (
        <View style={styles.errorBox}>
          <Text style={styles.error}>{error}</Text>
          <PrimaryButton label="Try again" onPress={() => void boot()} />
        </View>
      ) : (
        <ActivityIndicator color={colors.ink} style={{ marginTop: space.lg }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
    padding: space.lg,
    gap: 6,
  },
  brand: { fontFamily: fonts.serif, fontSize: 44, color: colors.ink },
  errorBox: { marginTop: space.lg, gap: space.md, alignItems: 'stretch', width: '100%', maxWidth: 360 },
  error: { ...type.body, textAlign: 'center' },
});

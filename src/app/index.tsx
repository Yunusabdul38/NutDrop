import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAppStore } from '../state/app-store';
import { colors, font, space } from '../theme';

/** Boot gate: decides between onboarding and the home screen. */
export default function Index() {
  const { status, error, boot } = useAppStore();

  // Dev-only: start Metro with EXPO_PUBLIC_DEV_AUTORUN_SELFTEST=1 to jump straight
  // into the on-device Cashu check (avoids iOS deep-link confirmation prompts).
  if (__DEV__ && process.env.EXPO_PUBLIC_DEV_AUTORUN_SELFTEST === '1') {
    return <Redirect href="/dev/cashu-check?autorun=1" />;
  }

  if (status === 'no_wallet') return <Redirect href="/welcome" />;
  if (status === 'ready') return <Redirect href="/home" />;

  return (
    <View style={styles.center}>
      <Text style={styles.logo}>🎁</Text>
      <Text style={styles.brand}>NutDrop</Text>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream, padding: space.lg },
  logo: { fontSize: 64 },
  brand: { ...font.title, color: colors.ink, marginTop: space.sm },
  errorBox: { marginTop: space.lg, gap: space.md, alignItems: 'stretch', width: '100%', maxWidth: 360 },
  error: { ...font.body, color: colors.inkSoft, textAlign: 'center' },
});

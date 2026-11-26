import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAppStore } from '../state/app-store';
import { colors, fonts, space, type } from '../theme';

/** Boot gate: decides between onboarding and the home screen. */
export default function Index() {
  const { status, error, boot } = useAppStore();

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

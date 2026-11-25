import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Notice } from '../components/Notice';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { useAppStore } from '../state/app-store';
import { colors, font, space } from '../theme';

export default function Welcome() {
  const createNewWallet = useAppStore((s) => s.createNewWallet);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onCreate = async () => {
    setBusy(true);
    setError(null);
    try {
      await createNewWallet();
      router.replace('/backup?onboarding=1');
    } catch {
      setError('We could not create your wallet. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      footer={
        <>
          {error ? <Notice tone="danger">{error}</Notice> : null}
          <PrimaryButton label="Create my wallet" onPress={onCreate} loading={busy} />
          <PrimaryButton label="I already have a wallet" variant="ghost" onPress={() => router.push('/restore')} disabled={busy} />
        </>
      }
    >
      <View style={styles.hero}>
        <Text style={styles.emoji} accessibilityElementsHidden>
          🎁
        </Text>
        <Text style={styles.brand}>NUTDROP</Text>
        <Text style={styles.title}>Give someone a little happiness.</Text>
        <Text style={styles.body}>
          Send real digital cash as a beautiful gift. No complicated payment instructions. Just create, share and surprise.
        </Text>
      </View>
      <View style={styles.steps}>
        {[
          ['💌', 'Pick an amount and a design'],
          ['✍️', 'Add a personal message'],
          ['🔗', 'Share a link — they tap to open'],
        ].map(([icon, text]) => (
          <View key={text} style={styles.step}>
            <Text style={styles.stepIcon}>{icon}</Text>
            <Text style={styles.stepText}>{text}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: space.xl },
  emoji: { fontSize: 84 },
  brand: { ...font.label, letterSpacing: 4, color: colors.goldDeep, marginTop: space.md },
  title: { ...font.title, color: colors.ink, textAlign: 'center', marginTop: space.sm },
  body: { ...font.body, color: colors.inkSoft, textAlign: 'center', marginTop: space.md },
  steps: { marginTop: space.xl, gap: space.md },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, padding: space.md, borderRadius: 16 },
  stepIcon: { fontSize: 24 },
  stepText: { ...font.body, color: colors.ink, flex: 1 },
});

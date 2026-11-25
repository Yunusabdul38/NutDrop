import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { Notice } from '../components/Notice';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { acknowledgeBackup, revealMnemonic } from '../core/security/seed';
import { secureStorage } from '../core/security/secure-storage';
import { useAppStore } from '../state/app-store';
import { colors, font, radius, space } from '../theme';

/** Shows the 12-word recovery phrase. Words live only in component state, never in a store or log. */
export default function Backup() {
  const { onboarding, next } = useLocalSearchParams<{ onboarding?: string; next?: string }>();
  const setAck = useAppStore((s) => s.setBackupAcknowledged);
  const [words, setWords] = useState<string[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (revealed && !words) void revealMnemonic().then(setWords);
  }, [revealed, words]);

  const done = async () => {
    await acknowledgeBackup();
    setAck();
    if (next) router.replace(next as never);
    else if (onboarding) router.replace('/home');
    else router.back();
  };

  return (
    <Screen
      footer={
        revealed ? (
          <>
            <View style={styles.confirmRow}>
              <Switch value={confirmed} onValueChange={setConfirmed} accessibilityLabel="I saved my recovery phrase" />
              <Text style={styles.confirmText}>I wrote these words down somewhere safe.</Text>
            </View>
            <PrimaryButton label="Continue" onPress={done} disabled={!confirmed} />
          </>
        ) : (
          <>
            <PrimaryButton label="Show my recovery phrase" onPress={() => setRevealed(true)} />
            {onboarding ? <PrimaryButton label="Remind me later" variant="ghost" onPress={() => router.replace('/home')} /> : null}
          </>
        )
      }
    >
      <Text style={styles.title}>Keep your gift money safe</Text>
      <Text style={styles.body}>
        Your wallet lives on this device. These 12 words are the only way to recover it if you lose your phone.
        NutDrop cannot recover them for you.
      </Text>
      {!secureStorage.isHardwareBacked ? (
        <Notice tone="warning" title="Browser wallet">
          This wallet is stored in your browser. Clearing site data deletes it. Back up the words, or move your sats to
          the NutDrop app.
        </Notice>
      ) : null}
      {revealed && words ? (
        <View style={styles.grid} accessibilityLabel="Recovery phrase">
          {words.map((w, i) => (
            <View key={i} style={styles.word}>
              <Text style={styles.index}>{i + 1}</Text>
              <Text style={styles.wordText} selectable>
                {w}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {revealed ? (
        <Notice tone="warning">Never share these words. Anyone with them can spend your money.</Notice>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...font.title, color: colors.ink, marginBottom: space.sm },
  body: { ...font.body, color: colors.inkSoft, marginBottom: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginVertical: space.lg },
  word: {
    width: '31%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: space.sm,
    borderWidth: 1,
    borderColor: colors.line,
  },
  index: { ...font.small, color: colors.inkMuted, width: 18 },
  wordText: { ...font.label, color: colors.ink },
  confirmRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  confirmText: { ...font.body, color: colors.ink, flex: 1 },
});

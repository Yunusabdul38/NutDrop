import { router, useLocalSearchParams } from 'expo-router';
import { Check, Eye, KeyRound } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Notice } from '../components/Notice';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { acknowledgeBackup, revealMnemonic } from '../core/security/seed';
import { secureStorage } from '../core/security/secure-storage';
import { useAppStore } from '../state/app-store';
import { colors, fonts, radius, space, type } from '../theme';

/** Recovery phrase. Words live only in component state: never a store, never a log. */
export default function Backup() {
  const { onboarding, next } = useLocalSearchParams<{ onboarding?: string; next?: string }>();
  const setAck = useAppStore((s) => s.setBackupAcknowledged);
  const [words, setWords] = useState<string[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (revealed && !words) void revealMnemonic().then(setWords);
  }, [revealed, words]);

  const leave = () => {
    if (next) router.replace(next as never);
    else if (onboarding) router.replace('/home');
    else router.back();
  };

  const done = async () => {
    await acknowledgeBackup();
    setAck();
    leave();
  };

  return (
    <Screen
      footer={
        revealed ? (
          <PrimaryButton label="I’ve saved it" icon={Check} onPress={done} disabled={!confirmed} />
        ) : (
          <>
            <PrimaryButton label="Show recovery phrase" icon={Eye} onPress={() => setRevealed(true)} />
            {onboarding ? <PrimaryButton label="I’ll do this later" variant="ghost" onPress={leave} /> : null}
          </>
        )
      }
    >
      {onboarding ? (
        <Animated.View entering={FadeInDown.duration(400)} style={styles.ready}>
          <View style={styles.readyIcon}>
            <Check size={22} color={colors.paper} strokeWidth={2.6} />
          </View>
          <Text style={type.overline}>Wallet ready</Text>
        </Animated.View>
      ) : null}

      <Text style={styles.title}>Keep your gifts safe</Text>
      <Text style={styles.body}>
        Your wallet lives only on this phone. These 12 words are the one way to get it back if the phone is lost. Write
        them down and keep them private — NutDrop can’t recover them for you.
      </Text>

      {!secureStorage.isHardwareBacked ? (
        <Notice tone="warning" title="Browser wallet">
          This wallet is stored in your browser. Clearing site data deletes it.
        </Notice>
      ) : null}

      <View style={styles.phraseBox}>
        {revealed && words ? (
          <Animated.View entering={FadeIn.duration(300)} style={styles.grid} accessibilityLabel="Recovery phrase">
            {words.map((w, i) => (
              <View key={i} style={styles.word}>
                <Text style={styles.index}>{String(i + 1).padStart(2, '0')}</Text>
                <Text style={styles.wordText} selectable>
                  {w}
                </Text>
              </View>
            ))}
          </Animated.View>
        ) : (
          <View style={styles.hidden}>
            <KeyRound size={22} color={colors.muted} strokeWidth={1.8} />
            <Text style={styles.hiddenText}>Make sure no one can see your screen</Text>
          </View>
        )}
      </View>

      {revealed ? (
        <Pressable
          onPress={() => setConfirmed((v) => !v)}
          style={styles.confirmRow}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: confirmed }}
        >
          <View style={[styles.checkbox, confirmed && styles.checkboxOn]}>
            {confirmed ? <Check size={14} color={colors.paper} strokeWidth={3} /> : null}
          </View>
          <Text style={styles.confirmText}>I wrote these 12 words down somewhere safe.</Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  ready: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2, marginBottom: space.lg },
  readyIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.positive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...type.title, marginBottom: space.sm + 4 },
  body: { ...type.body, marginBottom: space.lg },
  phraseBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: space.md,
    minHeight: 220,
    justifyContent: 'center',
    marginBottom: space.md,
  },
  hidden: { alignItems: 'center', gap: space.sm },
  hiddenText: { ...type.caption },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  word: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 6,
  },
  index: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, width: 20 },
  wordText: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  confirmRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4, paddingVertical: space.sm },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  confirmText: { ...type.bodyStrong, flex: 1, fontSize: 15 },
});

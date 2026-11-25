import { Redirect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../../components/PrimaryButton';
import { runCashuSelfTest, type StepResult } from '../../core/cashu/self-test';
import { colors, font, radius, space } from '../../theme';

const ICON = { ok: '✅', fail: '❌', info: 'ℹ️' } as const;

/** DEV-ONLY: on-device Cashu integration check. Open via nutdrop://dev/cashu-check */
export default function CashuCheck() {
  const { autorun } = useLocalSearchParams<{ autorun?: string }>();
  const [results, setResults] = useState<StepResult[]>([]);
  const [running, setRunning] = useState(false);
  const started = useRef(false);

  const run = useCallback(async () => {
    setResults([]);
    setRunning(true);
    await runCashuSelfTest((r) => {
      setResults((prev) => [...prev, r]);
      // Mirror to Metro so results are visible in the terminal too (no secrets in here).
      console.log(`[cashu-check] ${ICON[r.status]} ${r.step}${r.detail ? ` — ${r.detail}` : ''}${r.ms != null ? ` (${r.ms}ms)` : ''}`);
    });
    setRunning(false);
  }, []);

  useEffect(() => {
    if (__DEV__ && autorun === '1' && !started.current) {
      started.current = true;
      void run();
    }
  }, [autorun, run]);

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.fill}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Cashu integration check</Text>
        <Text style={styles.body}>
          Two separate Coco wallets (own SQLite DB + SecureStore seed) do a real send/receive of test ecash.
        </Text>
        <PrimaryButton label={running ? 'Running…' : 'Run check'} onPress={run} loading={running} />
        <View style={styles.list}>
          {results.map((r, i) => (
            <View key={i} style={styles.row} testID={`step-${i}`}>
              <Text style={styles.icon}>{ICON[r.status]}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.step}>{r.step}</Text>
                {r.detail ? <Text style={styles.detail}>{r.detail}</Text> : null}
              </View>
              {r.ms != null ? <Text style={styles.ms}>{r.ms}ms</Text> : null}
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.cream },
  content: { padding: space.lg, gap: space.md },
  title: { ...font.title, color: colors.ink },
  body: { ...font.body, color: colors.inkSoft },
  list: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.card, borderRadius: radius.md, padding: space.md },
  icon: { fontSize: 16 },
  step: { ...font.label, color: colors.ink },
  detail: { ...font.small, color: colors.inkSoft, marginTop: 2 },
  ms: { ...font.small, color: colors.inkMuted },
});

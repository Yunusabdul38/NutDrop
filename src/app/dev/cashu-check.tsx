import { Redirect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../../components/PrimaryButton';
import { runCashuSelfTest, type StepResult } from '../../core/cashu/self-test';
import { runAppFlowTest } from '../../core/dev/app-flow-test';
import { colors, radius, space, type } from '../../theme';

const ICON = { ok: '✅', fail: '❌', info: 'ℹ️' } as const;

/** Module-level so a re-mounted screen can't start a second concurrent run. */
let suiteRunning = false;
let autorunDone = false;

/** DEV-ONLY: on-device Cashu integration check. Open via nutdrop://dev/cashu-check */
export default function CashuCheck() {
  const { autorun, suite } = useLocalSearchParams<{ autorun?: string; suite?: string }>();
  const appSuite = suite === 'app';
  const [results, setResults] = useState<StepResult[]>([]);
  const [running, setRunning] = useState(false);
  const started = useRef(false);

  const run = useCallback(async () => {
    if (suiteRunning) return;
    suiteRunning = true;
    setResults([]);
    setRunning(true);
    const runner = appSuite ? runAppFlowTest : runCashuSelfTest;
    await runner((r) => {
      setResults((prev) => [...prev, r]);
      // Mirror to Metro so results are visible in the terminal too (no secrets in here).
      console.log(
        `[cashu-check] ${ICON[r.status]} ${r.step}${r.detail ? ` — ${r.detail}` : ''}${r.ms != null ? ` (${r.ms}ms)` : ''}`,
      );
    });
    setRunning(false);
    suiteRunning = false;
  }, [appSuite]);

  useEffect(() => {
    if (__DEV__ && autorun === '1' && !started.current && !autorunDone) {
      started.current = true;
      autorunDone = true;
      void run();
    }
  }, [autorun, run]);

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.fill}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{appSuite ? 'App flow check' : 'Cashu integration check'}</Text>
        <Text style={styles.body}>
          {appSuite
            ? 'Your wallet runs the real app flows: top up, create and share a gift, a separate wallet claims it, receive a gift, take one back.'
            : 'Two separate Coco wallets (own SQLite DB + SecureStore seed) do a real send/receive of test ecash.'}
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
  fill: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.lg, gap: space.md },
  title: { ...type.title, color: colors.ink },
  body: { ...type.body, color: colors.ink2 },
  list: { gap: space.sm },
  row: {
    flexDirection: 'row',
    gap: space.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space.md,
  },
  icon: { fontSize: 16 },
  step: { ...type.label, color: colors.ink },
  detail: { ...type.caption, color: colors.ink2, marginTop: 2 },
  ms: { ...type.caption, color: colors.muted },
});

import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Notice } from '../components/Notice';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { IS_TEST_MINT } from '../config';
import { NutDropError } from '../core/cashu/errors';
import { walletService } from '../core/cashu/wallet-service';
import { useAppStore } from '../state/app-store';
import { colors, font, radius, space } from '../theme';
import { formatSats } from '../utils/amount';

const PRESETS = [1_000, 5_000, 21_000];

/**
 * Fund the wallet with a Lightning invoice (bolt11 mint quote). We only report
 * success when Coco finalizes the mint operation and the proofs are saved.
 */
export default function TopUp() {
  const refreshBalance = useAppStore((s) => s.refreshBalance);
  const [amount, setAmount] = useState(PRESETS[1]);
  const [invoice, setInvoice] = useState<string | null>(null);
  const [phase, setPhase] = useState<'pick' | 'waiting' | 'done' | 'error'>('pick');
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<() => void>(() => {});

  useEffect(() => () => cancelRef.current(), []);

  const start = async () => {
    setError(null);
    setPhase('waiting');
    try {
      const topUp = await walletService.createTopUp(amount);
      cancelRef.current = topUp.cancel;
      setInvoice(topUp.invoice);
      await topUp.completed;
      await refreshBalance();
      setPhase('done');
    } catch (err) {
      setError(err instanceof NutDropError ? err.message : 'Could not add sats. Nothing was charged.');
      setPhase('error');
    }
  };

  if (phase === 'done') {
    return (
      <Screen footer={<PrimaryButton label="Done" onPress={() => router.back()} />}>
        <View style={styles.center}>
          <Text style={{ fontSize: 64 }}>✨</Text>
          <Text style={styles.title}>+{formatSats(amount)} sats</Text>
          <Text style={styles.body}>Added to your wallet. Time to make someone smile.</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        phase === 'pick' || phase === 'error' ? (
          <PrimaryButton label={`Get ${formatSats(amount)} sats`} onPress={start} />
        ) : null
      }
    >
      {IS_TEST_MINT ? (
        <Notice tone="warning" title="Test sats">
          This is a test mint. The invoice is paid automatically and the sats have no real value.
        </Notice>
      ) : null}

      {phase === 'pick' || phase === 'error' ? (
        <>
          <Text style={styles.label}>How many sats?</Text>
          <View style={styles.chips}>
            {PRESETS.map((p) => (
              <Pressable
                key={p}
                onPress={() => setAmount(p)}
                style={[styles.chip, amount === p && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: amount === p }}
              >
                <Text style={[styles.chipText, amount === p && styles.chipTextActive]}>{formatSats(p)}</Text>
              </Pressable>
            ))}
          </View>
          {error ? <Notice tone="danger">{error}</Notice> : null}
        </>
      ) : (
        <View style={styles.center}>
          {invoice ? (
            <>
              <Text style={styles.body}>Pay this Lightning invoice from any Lightning wallet.</Text>
              <View style={styles.qr}>
                <QRCode value={invoice} size={220} color={colors.ink} />
              </View>
              <PrimaryButton
                label="Copy invoice"
                variant="secondary"
                onPress={() => Clipboard.setStringAsync(invoice)}
              />
            </>
          ) : null}
          <View style={styles.waiting}>
            <ActivityIndicator color={colors.ink} />
            <Text style={styles.body}>Waiting for payment…</Text>
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.md, marginTop: space.lg },
  title: { ...font.title, color: colors.ink },
  body: { ...font.body, color: colors.inkSoft, textAlign: 'center' },
  label: { ...font.heading, color: colors.ink, marginTop: space.lg, marginBottom: space.md },
  chips: { flexDirection: 'row', gap: space.sm, marginBottom: space.md },
  chip: {
    flex: 1,
    paddingVertical: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  chipActive: { borderColor: colors.ink, backgroundColor: colors.creamDeep },
  chipText: { ...font.label, fontSize: 17, color: colors.inkSoft },
  chipTextActive: { color: colors.ink },
  qr: { padding: space.md, backgroundColor: colors.white, borderRadius: radius.lg },
  waiting: { flexDirection: 'row', gap: space.sm, alignItems: 'center', marginTop: space.md },
});

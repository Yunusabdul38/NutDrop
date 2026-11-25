import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { Check, Copy, Zap } from 'lucide-react-native';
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
import { colors, fonts, radius, space, type } from '../theme';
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
          <View style={styles.doneIcon}>
            <Check size={28} color={colors.paper} strokeWidth={2.6} />
          </View>
          <View style={styles.amountRow}>
            <Text style={styles.title}>+{formatSats(amount)}</Text>
            <Text style={styles.unit}>sats</Text>
          </View>
          <Text style={styles.body}>Added to your wallet. Time to make someone smile.</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        phase === 'pick' || phase === 'error' ? (
          <PrimaryButton label={`Add ${formatSats(amount)} sats`} icon={Zap} onPress={start} />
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
          <Text style={styles.label}>How much would you like to add?</Text>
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
                <QRCode value={invoice} size={220} color={colors.ink} backgroundColor={colors.surface} />
              </View>
              <PrimaryButton
                label="Copy invoice"
                icon={Copy}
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
  center: { alignItems: 'center', gap: space.md, marginTop: space.xl },
  doneIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.positive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  title: { fontFamily: fonts.serif, fontSize: 64, lineHeight: 70, color: colors.ink, letterSpacing: -1 },
  unit: { fontFamily: fonts.sansSemibold, fontSize: 17, color: colors.ink2 },
  body: { ...type.body, textAlign: 'center' },
  label: { ...type.title, fontSize: 28, lineHeight: 32, marginTop: space.lg, marginBottom: space.lg },
  chips: { flexDirection: 'row', gap: space.sm, marginBottom: space.md },
  chip: {
    flex: 1,
    paddingVertical: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipActive: { borderColor: colors.ink, backgroundColor: colors.ink },
  chipText: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink },
  chipTextActive: { color: colors.paper },
  qr: {
    padding: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  waiting: { flexDirection: 'row', gap: space.sm, alignItems: 'center', marginTop: space.md },
});

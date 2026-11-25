import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Keypad } from '../../components/Keypad';
import { PrimaryButton } from '../../components/PrimaryButton';
import { StepHeader } from '../../components/StepHeader';
import { useAppStore } from '../../state/app-store';
import { useDraftStore } from '../../state/draft-store';
import { colors, fonts, radius, space, type } from '../../theme';
import { amountErrorMessage, formatSats, MAX_GIFT_SATS, validateGiftAmount } from '../../utils/amount';

const SUGGESTED = [500, 1_000, 2_100, 5_000, 10_000];

export default function Amount() {
  const spendable = useAppStore((s) => s.balance?.spendable ?? 0);
  const draft = useDraftStore();
  const [digits, setDigits] = useState(draft.amount ? String(draft.amount) : '');

  const validation = validateGiftAmount(digits, spendable);
  const value = digits ? Number(digits) : 0;

  const onKey = (k: string) => {
    if (k === 'clear') return setDigits('');
    if (k === 'del') return setDigits((d) => d.slice(0, -1));
    setDigits((d) => {
      const next = (d === '0' ? '' : d) + k;
      return Number(next) > MAX_GIFT_SATS ? d : next;
    });
  };

  const next = () => {
    if (!validation.ok) return;
    draft.set({ amount: validation.sats });
    router.push('/send/design');
  };

  const error = digits && !validation.ok ? amountErrorMessage[validation.reason] : null;

  return (
    <SafeAreaView style={styles.fill} edges={['bottom']}>
      <View style={styles.column}>
        <StepHeader step={1} title="How much?" />

        <View style={styles.display}>
          <Text
            style={[styles.amount, !digits && styles.placeholder]}
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityLabel={`${formatSats(value)} sats`}
            accessibilityLiveRegion="polite"
          >
            {formatSats(value)}
          </Text>
          <Text style={styles.unit}>sats</Text>
          <Text style={[type.caption, styles.balance, error && styles.error]}>
            {error ?? `You have ${formatSats(spendable)} sats`}
          </Text>
        </View>

        <View style={styles.chips}>
          {SUGGESTED.map((s) => {
            const active = value === s;
            const affordable = s <= spendable;
            return (
              <Pressable
                key={s}
                onPress={() => setDigits(String(s))}
                disabled={!affordable}
                style={[styles.chip, active && styles.chipActive, !affordable && styles.chipDisabled]}
                accessibilityRole="button"
                accessibilityLabel={`${formatSats(s)} sats`}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{formatSats(s)}</Text>
              </Pressable>
            );
          })}
        </View>

        <Keypad onKey={onKey} />
        <PrimaryButton label="Continue" iconRight={ArrowRight} onPress={next} disabled={!validation.ok} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  column: {
    flex: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.md,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  display: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 140 },
  amount: { fontFamily: fonts.serif, fontSize: 72, lineHeight: 80, letterSpacing: -2, color: colors.ink },
  placeholder: { color: colors.lineStrong },
  unit: { fontFamily: fonts.sansSemibold, fontSize: 16, color: colors.ink2, marginTop: -4 },
  balance: { marginTop: space.sm },
  error: { color: colors.danger },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginBottom: space.md },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipDisabled: { opacity: 0.35 },
  chipText: { fontFamily: fonts.sansSemibold, fontSize: 13.5, color: colors.ink },
  chipTextActive: { color: colors.paper },
});

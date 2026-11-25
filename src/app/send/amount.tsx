import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { useAppStore } from '../../state/app-store';
import { useDraftStore } from '../../state/draft-store';
import { colors, font, radius, space } from '../../theme';
import { amountErrorMessage, formatSats, parseSats, validateGiftAmount } from '../../utils/amount';

const SUGGESTED = [500, 1_000, 2_100, 5_000, 10_000];

export default function Amount() {
  const spendable = useAppStore((s) => s.balance?.spendable ?? 0);
  const draft = useDraftStore();
  const [input, setInput] = useState(draft.amount ? String(draft.amount) : '');
  const [touched, setTouched] = useState(false);

  const validation = validateGiftAmount(input, spendable);
  const showError = touched && !validation.ok && input !== '';
  const parsed = parseSats(input);

  const next = () => {
    setTouched(true);
    if (!validation.ok) return;
    draft.set({ amount: validation.sats });
    router.push('/send/design');
  };

  return (
    <Screen footer={<PrimaryButton label="Continue" onPress={next} disabled={!validation.ok} />}>
      <Text style={styles.title}>How much happiness{'\n'}are you sending?</Text>

      <View style={styles.amountBox}>
        <TextInput
          value={parsed !== null ? formatSats(parsed) : input}
          onChangeText={(t) => {
            setTouched(true);
            setInput(t.replace(/[^\d]/g, ''));
          }}
          keyboardType="number-pad"
          inputMode="numeric"
          placeholder="0"
          placeholderTextColor={colors.line}
          style={styles.amountInput}
          autoFocus
          maxLength={9}
          accessibilityLabel="Gift amount in sats"
        />
        <Text style={styles.unit}>sats</Text>
      </View>

      <View style={styles.chips}>
        {SUGGESTED.map((s) => (
          <Pressable
            key={s}
            onPress={() => {
              setTouched(true);
              setInput(String(s));
            }}
            disabled={s > spendable}
            style={[styles.chip, parsed === s && styles.chipActive, s > spendable && { opacity: 0.35 }]}
            accessibilityRole="button"
            accessibilityLabel={`${formatSats(s)} sats`}
          >
            <Text style={[styles.chipText, parsed === s && styles.chipTextActive]}>{formatSats(s)}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.balance, showError && styles.error]} accessibilityLiveRegion="polite">
        {showError && !validation.ok ? amountErrorMessage[validation.reason] : `Your balance: ${formatSats(spendable)} sats`}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...font.title, color: colors.ink, textAlign: 'center', marginTop: space.md },
  amountBox: { alignItems: 'center', marginVertical: space.xl },
  amountInput: {
    fontSize: 64,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
    minWidth: 120,
    letterSpacing: -2,
    padding: 0,
  },
  unit: { ...font.heading, color: colors.inkMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  chip: {
    paddingHorizontal: space.md + 2,
    paddingVertical: space.sm + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  chipActive: { borderColor: colors.ink, backgroundColor: colors.creamDeep },
  chipText: { ...font.label, color: colors.inkSoft },
  chipTextActive: { color: colors.ink },
  balance: { ...font.body, color: colors.inkMuted, textAlign: 'center', marginTop: space.lg },
  error: { color: colors.danger, fontWeight: '600' },
});

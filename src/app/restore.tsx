import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { Notice } from '../components/Notice';
import { PrimaryButton } from '../components/PrimaryButton';
import { Screen } from '../components/Screen';
import { useAppStore } from '../state/app-store';
import { colors, font, radius, space } from '../theme';

export default function Restore() {
  const restoreWallet = useAppStore((s) => s.restoreWallet);
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wordCount = phrase.trim() ? phrase.trim().split(/\s+/).length : 0;

  const onRestore = async () => {
    setBusy(true);
    setError(null);
    try {
      await restoreWallet(phrase);
      router.replace('/home');
    } catch (err) {
      setError(err instanceof Error && /not valid/.test(err.message) ? err.message : 'We could not restore this wallet.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen footer={<PrimaryButton label="Restore wallet" onPress={onRestore} loading={busy} disabled={wordCount !== 12} />}>
      <Text style={styles.body}>Enter your 12-word recovery phrase, separated by spaces.</Text>
      <TextInput
        style={styles.input}
        value={phrase}
        onChangeText={setPhrase}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        importantForAutofill="no"
        secureTextEntry={false}
        placeholder="word1 word2 word3 …"
        placeholderTextColor={colors.inkMuted}
        accessibilityLabel="Recovery phrase"
      />
      <Text style={styles.count}>{wordCount} / 12 words</Text>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Notice tone="info" title="Unopened gifts come back">
        Gifts you sent that nobody has opened yet will show up in your balance again. Spending those sats cancels the
        gifts, so their links stop working.
      </Notice>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { ...font.body, color: colors.inkSoft, marginBottom: space.md },
  input: {
    ...font.body,
    minHeight: 140,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    padding: space.md,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  count: { ...font.small, color: colors.inkMuted, marginVertical: space.sm, textAlign: 'right' },
});

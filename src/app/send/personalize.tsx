import { router } from 'expo-router';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { textLength } from '../../core/gifts/gift-validation';
import { useDraftStore } from '../../state/draft-store';
import { colors, font, radius, space } from '../../theme';
import { MESSAGE_MAX_LENGTH, NAME_MAX_LENGTH } from '../../types/gift';

const SUGGESTIONS: Record<string, string> = {
  birthday: 'Happy birthday! Hope this brings a smile to your face. 🎂',
  thank_you: 'Thank you so much — this is just a little something from me. 💛',
  celebration: 'Congratulations! You earned this. 🎉',
  surprise: 'Just because you’re awesome. ✨',
};

export default function Personalize() {
  const { recipientName, senderName, message, theme, set } = useDraftStore();
  const messageLen = textLength(message);

  return (
    <Screen
      footer={
        <PrimaryButton label="Preview gift" onPress={() => router.push('/send/preview')} disabled={messageLen > MESSAGE_MAX_LENGTH} />
      }
    >
      <Text style={styles.title}>Make it personal</Text>

      <Text style={styles.label}>Who is this gift for?</Text>
      <TextInput
        style={styles.input}
        value={recipientName}
        onChangeText={(v) => set({ recipientName: v })}
        placeholder="Recipient name (optional)"
        placeholderTextColor={colors.inkMuted}
        maxLength={NAME_MAX_LENGTH}
        autoCapitalize="words"
        accessibilityLabel="Recipient name"
      />

      <Text style={styles.label}>Your message</Text>
      <TextInput
        style={[styles.input, styles.message]}
        value={message}
        onChangeText={(v) => set({ message: v })}
        placeholder={SUGGESTIONS[theme]}
        placeholderTextColor={colors.inkMuted}
        multiline
        accessibilityLabel="Gift message"
      />
      <View style={styles.counterRow}>
        {!message ? (
          <Text style={styles.suggest} onPress={() => set({ message: SUGGESTIONS[theme] })} accessibilityRole="button">
            Use suggestion
          </Text>
        ) : (
          <View />
        )}
        <Text style={[styles.counter, messageLen > MESSAGE_MAX_LENGTH && { color: colors.danger }]}>
          {messageLen}/{MESSAGE_MAX_LENGTH}
        </Text>
      </View>

      <Text style={styles.label}>From</Text>
      <TextInput
        style={styles.input}
        value={senderName}
        onChangeText={(v) => set({ senderName: v })}
        placeholder="Your name (optional)"
        placeholderTextColor={colors.inkMuted}
        maxLength={NAME_MAX_LENGTH}
        autoCapitalize="words"
        accessibilityLabel="Your name"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...font.title, color: colors.ink, marginBottom: space.md },
  label: { ...font.label, color: colors.ink, marginTop: space.lg, marginBottom: space.sm },
  input: {
    ...font.body,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    paddingHorizontal: space.md,
    paddingVertical: 14,
    color: colors.ink,
  },
  message: { minHeight: 120, textAlignVertical: 'top' },
  counterRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  suggest: { ...font.small, color: colors.goldDeep, fontWeight: '700' },
  counter: { ...font.small, color: colors.inkMuted },
});

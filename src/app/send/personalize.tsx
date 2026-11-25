import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { GiftCard } from '../../components/GiftCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { StepHeader } from '../../components/StepHeader';
import { textLength } from '../../core/gifts/gift-validation';
import { useDraftStore } from '../../state/draft-store';
import { colors, fonts, radius, space, type } from '../../theme';
import { MESSAGE_MAX_LENGTH, NAME_MAX_LENGTH } from '../../types/gift';

const SUGGESTIONS: Record<string, string> = {
  birthday: 'Happy birthday! Hope this brings a smile to your face.',
  thank_you: 'Thank you so much — this is just a little something from me.',
  celebration: 'Congratulations! You earned this.',
  happy: 'Thinking of you. Hope this makes you smile.',
  blessing: 'Wishing you every blessing. You deserve good things.',
  support: 'Sending a little support your way. I’m with you.',
  surprise: 'Just because you’re wonderful.',
};

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  maxLength,
  counter,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  multiline?: boolean;
  maxLength?: number;
  counter?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={type.overline}>{label}</Text>
        {counter ? <Text style={type.caption}>{counter}</Text> : null}
      </View>
      <TextInput
        style={[styles.input, multiline && styles.multiline, focused && styles.inputFocused]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        maxLength={maxLength}
        autoCapitalize={multiline ? 'sentences' : 'words'}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={label}
      />
    </View>
  );
}

export default function Personalize() {
  const { recipientName, senderName, anonymous, message, theme, amount, set } = useDraftStore();
  const messageLen = textLength(message);
  const tooLong = messageLen > MESSAGE_MAX_LENGTH;

  return (
    <Screen
      edges={['bottom']}
      footer={
        <PrimaryButton
          label="Continue"
          iconRight={ArrowRight}
          onPress={() => router.push('/send/delivery')}
          disabled={tooLong}
        />
      }
    >
      <StepHeader step={3} title="Make it personal" />

      <View style={styles.preview}>
        <GiftCard theme={theme} amount={amount} recipientName={recipientName.trim() || undefined} />
      </View>

      <Field
        label="To"
        value={recipientName}
        onChangeText={(v) => set({ recipientName: v })}
        placeholder="Their name (optional)"
        maxLength={NAME_MAX_LENGTH}
      />
      <Field
        label="Message"
        value={message}
        onChangeText={(v) => set({ message: v })}
        placeholder={SUGGESTIONS[theme]}
        multiline
        counter={`${messageLen}/${MESSAGE_MAX_LENGTH}`}
      />
      {!message ? (
        <Pressable onPress={() => set({ message: SUGGESTIONS[theme] })} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.suggest}>Use this message</Text>
        </Pressable>
      ) : null}
      {!anonymous ? (
        <Field
          label="From"
          value={senderName}
          onChangeText={(v) => set({ senderName: v })}
          placeholder="Your name"
          maxLength={NAME_MAX_LENGTH}
        />
      ) : null}
      <Pressable
        onPress={() => set({ anonymous: !anonymous })}
        style={styles.anonRow}
        accessibilityRole="switch"
        accessibilityState={{ checked: anonymous }}
      >
        <View style={styles.flex}>
          <Text style={type.label}>Send anonymously</Text>
          <Text style={type.caption}>They’ll see “A gift from someone”. Your name never leaves this phone.</Text>
        </View>
        <Switch
          value={anonymous}
          onValueChange={(v) => set({ anonymous: v })}
          trackColor={{ true: colors.ink, false: colors.line }}
          thumbColor={colors.surface}
          ios_backgroundColor={colors.line}
        />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  anonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  preview: { marginBottom: space.lg, paddingHorizontal: space.lg },
  field: { marginBottom: space.md },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.sm },
  input: {
    fontFamily: fonts.sansRegular,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.md,
    paddingVertical: 14,
  },
  inputFocused: { borderColor: colors.ink },
  multiline: { minHeight: 110, textAlignVertical: 'top', fontFamily: fonts.serifItalic, fontSize: 20, lineHeight: 26 },
  suggest: {
    fontFamily: fonts.sansSemibold,
    fontSize: 14,
    color: colors.ink,
    textDecorationLine: 'underline',
    marginTop: -space.sm,
    marginBottom: space.md,
  },
});

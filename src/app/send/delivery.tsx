import { router } from 'expo-router';
import { ArrowRight, Check, Link2, Mail, Trophy, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { StepHeader } from '../../components/StepHeader';
import { answerStrength } from '../../core/gifts/gift-lock';
import { isLocked, useDraftStore, type Delivery } from '../../state/draft-store';
import { colors, fonts, radius, space, type } from '../../theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const OPTIONS: { key: Delivery; icon: LucideIcon; title: string; body: string }[] = [
  { key: 'link', icon: Link2, title: 'Send a link', body: 'Share it in any app, show a QR code, or copy it.' },
  { key: 'email', icon: Mail, title: 'Email it', body: 'We email them a link to open their gift.' },
  { key: 'giveaway', icon: Trophy, title: 'Giveaway', body: 'Post it anywhere. The first to crack the code wins.' },
];

function Option({
  icon: Icon,
  title,
  body,
  selected,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.option, selected && styles.optionOn, pressed && styles.pressed]}
    >
      <View style={[styles.optionIcon, selected && styles.optionIconOn]}>
        <Icon size={20} color={selected ? colors.paper : colors.ink} strokeWidth={1.8} />
      </View>
      <View style={styles.flex}>
        <Text style={type.label}>{title}</Text>
        <Text style={type.caption}>{body}</Text>
      </View>
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected ? <Check size={13} color={colors.paper} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

function Field(props: React.ComponentProps<typeof TextInput> & { label: string }) {
  const [focused, setFocused] = useState(false);
  const { label, style, ...rest } = props;
  return (
    <View style={styles.field}>
      <Text style={type.overline}>{label}</Text>
      <TextInput
        {...rest}
        placeholderTextColor={colors.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, focused && styles.inputFocused, style]}
        accessibilityLabel={label}
      />
    </View>
  );
}

export default function DeliveryStep() {
  const d = useDraftStore();
  const locked = isLocked(d);
  const mode = d.delivery === 'giveaway' ? 'giveaway' : 'private';
  const strength = locked ? answerStrength(d.lockAnswer, mode) : null;
  const emailOk = d.delivery !== 'email' || EMAIL_RE.test(d.recipientEmail.trim());
  const canContinue = emailOk && (!locked || (strength?.ok ?? false));

  return (
    <Screen
      edges={['bottom']}
      footer={
        <PrimaryButton
          label="Preview gift"
          iconRight={ArrowRight}
          onPress={() => router.push('/send/preview')}
          disabled={!canContinue}
        />
      }
    >
      <StepHeader step={4} title="How should it arrive?" />

      <View style={styles.options}>
        {OPTIONS.map((o) => (
          <Option
            key={o.key}
            icon={o.icon}
            title={o.title}
            body={o.body}
            selected={d.delivery === o.key}
            onPress={() => d.set({ delivery: o.key })}
          />
        ))}
      </View>

      {d.delivery === 'email' ? (
        <Animated.View entering={FadeIn.duration(200)}>
          <Field
            label="Their email"
            value={d.recipientEmail}
            onChangeText={(v) => d.set({ recipientEmail: v })}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
          />
          {d.recipientEmail && !emailOk ? <Text style={styles.error}>Check the email address.</Text> : null}
        </Animated.View>
      ) : null}

      <View style={styles.lockSection}>
        {d.delivery === 'giveaway' ? (
          <View style={styles.flex}>
            <Text style={type.label}>The code</Text>
            <Text style={type.caption}>
              Whoever enters this first wins the gift. Give a hint so it’s a fair puzzle.
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={() => d.set({ lockEnabled: !d.lockEnabled })}
            style={styles.lockRow}
            accessibilityRole="switch"
            accessibilityState={{ checked: d.lockEnabled }}
          >
            <View style={styles.flex}>
              <Text style={type.label}>Lock with a secret answer</Text>
              <Text style={type.caption}>They’ll need the answer to open it. Great for a hint only they’d get.</Text>
            </View>
            <Switch
              value={d.lockEnabled}
              onValueChange={(v) => d.set({ lockEnabled: v })}
              trackColor={{ true: colors.ink, false: colors.line }}
              thumbColor={colors.surface}
              ios_backgroundColor={colors.line}
            />
          </Pressable>
        )}

        {locked ? (
          <Animated.View entering={FadeIn.duration(200)} style={styles.lockFields}>
            <Field
              label="Hint"
              value={d.lockHint}
              onChangeText={(v) => d.set({ lockHint: v })}
              placeholder={mode === 'giveaway' ? 'e.g. The largest animal on Earth' : 'e.g. Where did we first meet?'}
              maxLength={160}
            />
            <Field
              label="Answer"
              value={d.lockAnswer}
              onChangeText={(v) => d.set({ lockAnswer: v })}
              placeholder={mode === 'giveaway' ? 'e.g. blue whale' : 'e.g. lagos island'}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {d.lockAnswer && strength && !strength.ok ? <Text style={styles.error}>{strength.message}</Text> : null}
            {strength?.ok && strength.warning ? <Notice tone="warning">{strength.warning}</Notice> : null}
            <Text style={type.caption}>Case and spaces don’t matter. We never store the answer.</Text>
          </Animated.View>
        ) : null}
      </View>

      {d.delivery === 'email' && !locked ? (
        <Notice tone="info">
          The gift link travels by email, so anyone who can read their inbox could open it. Add a secret answer for
          extra protection.
        </Notice>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  options: { gap: space.sm, marginBottom: space.lg },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  optionOn: { borderColor: colors.ink },
  pressed: { backgroundColor: colors.sunk },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.sunk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconOn: { backgroundColor: colors.ink },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  field: { gap: space.sm, marginBottom: space.md },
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
  error: {
    fontFamily: fonts.sansSemibold,
    fontSize: 13.5,
    color: colors.danger,
    marginTop: -space.sm,
    marginBottom: space.sm,
  },
  lockSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingTop: space.lg,
    marginBottom: space.md,
    gap: space.md,
  },
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  lockFields: { gap: 0 },
});

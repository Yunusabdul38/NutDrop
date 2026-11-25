import { router } from 'expo-router';
import { HandCoins } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FundraiserCard } from '../../components/FundraiserCard';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { ApiError } from '../../core/fundraisers/fundraiser-api';
import { fundraiserService } from '../../core/fundraisers/fundraiser-service';
import { colors, fonts, giftThemes, radius, space, type } from '../../theme';
import type { GiftTheme } from '../../types/gift';
import { parseSats } from '../../utils/amount';

const DESIGNS: GiftTheme[] = ['support', 'blessing', 'happy', 'celebration', 'thank_you'];

function Field(props: React.ComponentProps<typeof TextInput> & { label: string; note?: string }) {
  const [focused, setFocused] = useState(false);
  const { label, note, style, ...rest } = props;
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={type.overline}>{label}</Text>
        {note ? <Text style={type.caption}>{note}</Text> : null}
      </View>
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

export default function NewFundraiser() {
  const [title, setTitle] = useState('');
  const [story, setStory] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [goal, setGoal] = useState('');
  const [theme, setTheme] = useState<GiftTheme>('support');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const goalSats = goal.trim() ? parseSats(goal) : null;
  const valid = title.trim().length >= 3 && (goal.trim() === '' || (goalSats !== null && goalSats > 0));

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const f = await fundraiserService.create({
        title: title.trim(),
        story: story.trim(),
        organizer: organizer.trim(),
        goal: goalSats,
        theme,
      });
      router.replace(`/fundraiser/${f.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t create the fundraiser. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      edges={['bottom']}
      footer={
        <PrimaryButton label="Create fundraiser" icon={HandCoins} onPress={create} loading={busy} disabled={!valid} />
      }
    >
      <Text style={styles.title}>Raise money for a cause</Text>
      <Text style={[type.body, styles.lead]}>
        Share one link. Anyone can chip in, and every donation is locked so only your wallet can collect it.
      </Text>

      <View style={styles.preview}>
        <FundraiserCard theme={theme} title={title.trim() || 'Your cause'} raised={0} goal={goalSats || null} />
      </View>

      <View style={styles.designs}>
        {DESIGNS.map((d) => (
          <Pressable
            key={d}
            onPress={() => setTheme(d)}
            accessibilityRole="radio"
            accessibilityState={{ selected: d === theme }}
            accessibilityLabel={giftThemes[d].label}
            style={[styles.swatch, { backgroundColor: giftThemes[d].background }, d === theme && styles.swatchOn]}
          />
        ))}
      </View>

      <Field
        label="Title"
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Clean water for Kano"
        maxLength={60}
      />
      <Field
        label="Story"
        note={`${story.length}/600`}
        value={story}
        onChangeText={setStory}
        placeholder="Who is this for, and what will the money do?"
        multiline
        maxLength={600}
        style={styles.multiline}
      />
      <Field
        label="Goal"
        note="Optional"
        value={goal}
        onChangeText={(v) => setGoal(v.replace(/[^\d]/g, ''))}
        placeholder="Amount in sats"
        keyboardType="number-pad"
      />
      <Field
        label="Organised by"
        value={organizer}
        onChangeText={setOrganizer}
        placeholder="Your name"
        maxLength={40}
      />
      {error ? <Notice tone="danger">{error}</Notice> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...type.title, marginBottom: space.sm },
  lead: { marginBottom: space.lg },
  preview: { marginBottom: space.md },
  designs: { flexDirection: 'row', gap: space.sm, marginBottom: space.lg },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: 'transparent' },
  swatchOn: { borderColor: colors.ink },
  field: { gap: space.sm, marginBottom: space.md },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between' },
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
  multiline: { minHeight: 110, textAlignVertical: 'top' },
});

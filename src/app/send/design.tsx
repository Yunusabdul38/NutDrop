import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GiftCard } from '../../components/GiftCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { useDraftStore } from '../../state/draft-store';
import { colors, font, giftThemes, radius, space } from '../../theme';
import { GIFT_THEMES } from '../../types/gift';

export default function Design() {
  const { theme, amount, set } = useDraftStore();

  return (
    <Screen footer={<PrimaryButton label="Continue" onPress={() => router.push('/send/personalize')} />}>
      <Text style={styles.title}>Choose a gift design</Text>
      <View style={styles.grid}>
        {GIFT_THEMES.map((key) => {
          const t = giftThemes[key];
          const selected = key === theme;
          return (
            <Pressable
              key={key}
              onPress={() => set({ theme: key })}
              style={[styles.tile, { backgroundColor: t.background }, selected && { borderColor: t.accent }]}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${t.label} design`}
            >
              <Text style={styles.tileEmoji}>{t.emoji}</Text>
              <Text style={[styles.tileLabel, { color: t.ink }]}>{t.label}</Text>
              <Text style={[styles.tileTag, { color: t.accent }]}>{t.tagline}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.previewLabel}>Preview</Text>
      <GiftCard theme={theme} amount={amount} compact />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...font.title, color: colors.ink, marginBottom: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    width: '47%',
    flexGrow: 1,
    borderRadius: radius.lg,
    padding: space.md,
    borderWidth: 3,
    borderColor: 'transparent',
    minHeight: 120,
    justifyContent: 'flex-end',
  },
  tileEmoji: { fontSize: 34, position: 'absolute', top: space.md, left: space.md },
  tileLabel: { ...font.heading },
  tileTag: { ...font.small },
  previewLabel: { ...font.small, color: colors.inkMuted, textTransform: 'uppercase', letterSpacing: 1, marginTop: space.xl, marginBottom: space.sm },
});

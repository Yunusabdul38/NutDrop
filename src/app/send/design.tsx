import { router } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftCard } from '../../components/GiftCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import { StepHeader } from '../../components/StepHeader';
import { useDraftStore } from '../../state/draft-store';
import { colors, fonts, giftThemes, space, type } from '../../theme';
import { GIFT_THEMES, type GiftTheme } from '../../types/gift';

const GAP = 14;

export default function Design() {
  const { theme, amount, recipientName, set } = useDraftStore();
  const { width } = useWindowDimensions();
  const pageW = Math.min(width, 520);
  const cardW = pageW - space.lg * 2 - 20;
  const step = cardW + GAP;
  const side = (pageW - cardW) / 2;
  const list = useRef<FlatList<GiftTheme>>(null);
  const index = GIFT_THEMES.indexOf(theme);
  const t = giftThemes[theme];

  const select = (i: number) => {
    set({ theme: GIFT_THEMES[i] });
    list.current?.scrollToOffset({ offset: i * step, animated: true });
  };

  return (
    <SafeAreaView style={styles.fill} edges={['bottom']}>
      <View style={[styles.column, { width: pageW }]}>
        <View style={styles.pad}>
          <StepHeader step={2} title="Choose a design" />
        </View>

        <View style={styles.carousel}>
          <FlatList
            ref={list}
            data={GIFT_THEMES as unknown as GiftTheme[]}
            keyExtractor={(k) => k}
            horizontal
            style={styles.list}
            showsHorizontalScrollIndicator={false}
            snapToInterval={step}
            decelerationRate="fast"
            contentContainerStyle={{ paddingHorizontal: side, gap: GAP }}
            initialScrollIndex={Math.max(0, index)}
            getItemLayout={(_, i) => ({ length: step, offset: step * i, index: i })}
            onMomentumScrollEnd={(e) => {
              const i = Math.round(e.nativeEvent.contentOffset.x / step);
              if (GIFT_THEMES[i] && GIFT_THEMES[i] !== theme) set({ theme: GIFT_THEMES[i] });
            }}
            renderItem={({ item, index: i }) => (
              <Pressable
                onPress={() => select(i)}
                style={{ width: cardW, opacity: item === theme ? 1 : 0.55 }}
                accessibilityRole="radio"
                accessibilityState={{ selected: item === theme }}
                accessibilityLabel={`${giftThemes[item].label} design`}
              >
                <GiftCard theme={item} amount={amount} recipientName={recipientName.trim() || undefined} />
              </Pressable>
            )}
          />
          <View style={[styles.pad, styles.caption]}>
            <Text style={styles.name}>{t.label}</Text>
            <Text style={type.body}>{t.tagline}</Text>
            <View style={styles.dots}>
              {GIFT_THEMES.map((k) => (
                <View key={k} style={[styles.dot, k === theme && styles.dotActive]} />
              ))}
            </View>
          </View>
        </View>

        <View style={styles.pad}>
          <PrimaryButton label="Continue" iconRight={ArrowRight} onPress={() => router.push('/send/personalize')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  column: { flex: 1, alignSelf: 'center', paddingTop: space.sm, paddingBottom: space.md },
  pad: { paddingHorizontal: space.lg },
  carousel: { flex: 1, justifyContent: 'center', gap: space.lg },
  list: { flexGrow: 0 },
  caption: { alignItems: 'center', gap: 4 },
  name: { fontFamily: fonts.serif, fontSize: 30, color: colors.ink },
  dots: { flexDirection: 'row', gap: 6, marginTop: space.md },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lineStrong },
  dotActive: { width: 22, backgroundColor: colors.ink },
});

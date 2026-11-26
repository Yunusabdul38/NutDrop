import { router } from 'expo-router';
import { ArrowRight, Check, Download } from 'lucide-react-native';
import { ANDROID_APP_URL } from '../config';
import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftCard, GiftNote } from '../components/GiftCard';
import { Notice } from '../components/Notice';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAppStore } from '../state/app-store';
import { colors, fonts, radius, space, type } from '../theme';

const SLIDES = [
  {
    title: 'Money,\nwrapped.',
    body: 'Send real digital cash as a gift that looks and feels like one. No wallets to explain, no codes to copy.',
  },
  {
    title: 'Pick a design.\nWrite a note.',
    body: 'Choose a card for the occasion and say something only you would say.',
  },
  {
    title: 'They open it.\nIt’s theirs.',
    body: 'Share a link. They tap, the envelope opens, and the money lands in their wallet.',
  },
];

function Visual({ index, scrollX, width }: { index: number; scrollX: SharedValue<number>; width: number }) {
  const style = useAnimatedStyle(() => {
    const p = (scrollX.get() - index * width) / width; // -1..0..1
    return {
      opacity: interpolate(p, [-1, 0, 1], [0, 1, 0]),
      transform: [{ translateX: interpolate(p, [-1, 0, 1], [width * 0.35, 0, -width * 0.35]) }],
    };
  });
  const cardW = Math.min(width - space.lg * 2, 340) * 0.82;

  return (
    <Animated.View style={[styles.visual, style]}>
      {index === 0 ? (
        <View style={{ width: cardW, height: cardW * 0.9 }}>
          <View
            style={[
              styles.fan,
              { width: cardW, transform: [{ rotate: '-9deg' }, { translateX: -18 }, { translateY: 26 }] },
            ]}
          >
            <GiftCard theme="thank_you" amount={1000} bare />
          </View>
          <View
            style={[
              styles.fan,
              { width: cardW, transform: [{ rotate: '7deg' }, { translateX: 18 }, { translateY: 8 }] },
            ]}
          >
            <GiftCard theme="celebration" amount={5000} bare />
          </View>
          <View style={[styles.fan, { width: cardW, transform: [{ rotate: '-2deg' }, { translateY: -16 }] }]}>
            <GiftCard theme="birthday" amount={2100} recipientName="Musa" />
          </View>
        </View>
      ) : null}
      {index === 1 ? (
        <View style={{ width: cardW }}>
          <GiftNote
            message="Happy birthday! Hope this brings a smile to your face."
            senderName="Yunus"
            style={{ transform: [{ rotate: '2deg' }, { translateY: 70 }], marginHorizontal: space.md }}
          />
          <View style={[styles.fan, { width: cardW, transform: [{ rotate: '-3deg' }] }]}>
            <GiftCard theme="birthday" amount={2100} recipientName="Musa" />
          </View>
        </View>
      ) : null}
      {index === 2 ? (
        <View style={{ width: cardW, alignItems: 'center' }}>
          <GiftCard theme="surprise" amount={2100} recipientName="you" />
          <View style={styles.received}>
            <View style={styles.receivedIcon}>
              <Check size={14} color={colors.paper} strokeWidth={3} />
            </View>
            <Text style={styles.receivedText}>Added to your wallet</Text>
          </View>
        </View>
      ) : null}
    </Animated.View>
  );
}

export default function Welcome() {
  const createNewWallet = useAppStore((s) => s.createNewWallet);
  const { width } = useWindowDimensions();
  const pageW = Math.min(width, 520);
  const scrollX = useSharedValue(0);
  const scrollRef = useRef<Animated.ScrollView>(null);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isWeb = Platform.OS === 'web';
  const last = page === SLIDES.length - 1;

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.set(e.contentOffset.x);
  });

  const goTo = (i: number) => scrollRef.current?.scrollTo({ x: i * pageW, animated: true });

  const onCreate = async () => {
    setBusy(true);
    setError(null);
    try {
      await createNewWallet();
      // createNewWallet records start failures in the store instead of throwing.
      if (useAppStore.getState().status !== 'ready') {
        setError(useAppStore.getState().error ?? 'We could not set up your wallet. Please try again.');
        return;
      }
      router.replace('/backup?onboarding=1');
    } catch {
      setError('We could not set up your wallet. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.fill}>
      <View style={[styles.column, { width: pageW }]}>
        <View style={styles.header}>
          <Text style={styles.brand}>NutDrop</Text>
          {!last && !isWeb ? (
            <Pressable onPress={() => goTo(SLIDES.length - 1)} hitSlop={12} accessibilityRole="button">
              <Text style={styles.skip}>Skip</Text>
            </Pressable>
          ) : null}
        </View>

        <Animated.ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageW))}
          style={styles.fill}
        >
          {SLIDES.map((s, i) => (
            <View key={i} style={[styles.page, { width: pageW }]}>
              <Visual index={i} scrollX={scrollX} width={pageW} />
              <View style={styles.copy}>
                <Text style={styles.title}>{s.title}</Text>
                <Text style={styles.body}>{s.body}</Text>
              </View>
            </View>
          ))}
        </Animated.ScrollView>

        <View style={styles.footer}>
          <View style={styles.dots}>
            {SLIDES.map((_, i) => (
              <View key={i} style={[styles.dot, i === page && styles.dotActive]} />
            ))}
          </View>
          {error ? <Notice tone="danger">{error}</Notice> : null}
          {isWeb ? (
            <>
              <PrimaryButton
                label="Get NutDrop for Android"
                icon={Download}
                onPress={() => globalThis.location.assign(ANDROID_APP_URL)}
              />
              <Text style={styles.webNote}>
                Free, with test sats to try it. iPhone app coming soon. Got a gift link? Open it on your phone.
              </Text>
            </>
          ) : last ? (
            <>
              <PrimaryButton label="Create my wallet" onPress={onCreate} loading={busy} />
              <PrimaryButton
                label="I already have a wallet"
                variant="ghost"
                onPress={() => router.push('/restore')}
                disabled={busy}
              />
            </>
          ) : (
            <PrimaryButton label="Continue" iconRight={ArrowRight} onPress={() => goTo(page + 1)} />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  webNote: { ...type.caption, textAlign: 'center' },
  fill: { flex: 1, backgroundColor: colors.paper },
  column: { flex: 1, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    height: 44,
  },
  brand: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink },
  skip: { fontFamily: fonts.sansSemibold, fontSize: 15, color: colors.ink2 },
  page: { flex: 1, paddingHorizontal: space.lg },
  visual: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fan: { position: 'absolute' },
  copy: { paddingBottom: space.md, gap: space.sm + 4 },
  title: { ...type.display },
  body: { ...type.body, fontSize: 16.5, lineHeight: 25, maxWidth: 360 },
  footer: { paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.sm },
  dots: { flexDirection: 'row', gap: 6, marginBottom: space.md },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lineStrong },
  dotActive: { width: 22, backgroundColor: colors.ink },
  received: {
    marginTop: -18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  receivedIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.positive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receivedText: { fontFamily: fonts.sansSemibold, fontSize: 14, color: colors.ink },
});

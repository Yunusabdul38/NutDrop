import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Confetti } from '../../components/Confetti';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { ShareActions } from '../../components/ShareActions';
import { giftService } from '../../core/gifts/gift-service';
import { useAppStore } from '../../state/app-store';
import { useDraftStore } from '../../state/draft-store';
import { colors, font, giftThemes, space } from '../../theme';
import { formatSats } from '../../utils/amount';

export default function Success() {
  const { result, amount, recipientName, theme } = useDraftStore();
  const refreshGifts = useAppStore((s) => s.refreshGifts);

  useEffect(() => {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, []);

  if (!result) return <Redirect href="/home" />;

  const markShared = async () => {
    const gift = await giftService.getGift(result.giftId);
    if (gift) await giftService.markShared(gift);
    void refreshGifts();
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen footer={<PrimaryButton label="Done" variant="ghost" onPress={() => router.dismissTo('/home')} />}>
        <Animated.View entering={ZoomIn.springify().damping(12)} style={{ alignItems: 'center' }}>
          <Text style={styles.emoji}>{giftThemes[theme].emoji}</Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(150)}>
          <Text style={styles.title}>Your gift is ready!</Text>
          <Text style={styles.subtitle}>
            {formatSats(amount)} sats{recipientName.trim() ? ` for ${recipientName.trim()}` : ''}
          </Text>
          <Text style={styles.body}>Your surprise is waiting to be delivered.</Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(300)} style={{ marginTop: space.xl, gap: space.md }}>
          <ShareActions url={result.url} recipientName={recipientName.trim() || undefined} onShared={markShared} />
          <Notice tone="warning">Anyone with this link can claim the gift. Share it privately.</Notice>
          <PrimaryButton label="View my gifts" variant="ghost" onPress={() => router.dismissTo('/gifts')} />
        </Animated.View>
      </Screen>
      <Confetti colors={giftThemes[theme].confetti} />
    </View>
  );
}

const styles = StyleSheet.create({
  emoji: { fontSize: 96, marginTop: space.xl },
  title: { ...font.title, color: colors.ink, textAlign: 'center', marginTop: space.md },
  subtitle: { ...font.heading, color: colors.goldDeep, textAlign: 'center', marginTop: space.sm },
  body: { ...font.body, color: colors.inkSoft, textAlign: 'center', marginTop: space.sm },
});

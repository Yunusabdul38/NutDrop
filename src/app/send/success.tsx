import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useEffect } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Confetti } from '../../components/Confetti';
import { GiftCard } from '../../components/GiftCard';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { ShareActions } from '../../components/ShareActions';
import { giftService } from '../../core/gifts/gift-service';
import { useAppStore } from '../../state/app-store';
import { useDraftStore } from '../../state/draft-store';
import { colors, giftThemes, space, type } from '../../theme';

export default function Success() {
  const { result, amount, recipientName, theme, delivery, recipientEmail, lockEnabled } = useDraftStore();
  const refreshGifts = useAppStore((s) => s.refreshGifts);

  useEffect(() => {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, []);

  if (!result) return <Redirect href="/home" />;

  const name = recipientName.trim() || undefined;
  const locked = delivery === 'giveaway' || lockEnabled;
  const copy =
    delivery === 'giveaway'
      ? {
          overline: 'Giveaway live',
          title: 'Your giveaway is ready.',
          body: 'Post the link or QR code anywhere. The first person to crack the code wins.',
        }
      : delivery === 'email' && result.emailed
        ? {
            overline: 'Sent',
            title: `On its way to ${recipientEmail.trim()}.`,
            body: 'They’ll get an email with a link to open their gift. You can also share it yourself.',
          }
        : {
            overline: 'Wrapped and ready',
            title: name ? `Your gift for ${name} is ready.` : 'Your gift is ready.',
            body: 'Send the link however you like. They’ll open it with a tap.',
          };
  const markShared = async () => {
    const gift = await giftService.getGift(result.giftId);
    if (gift) await giftService.markShared(gift);
    void refreshGifts();
  };

  return (
    <View style={styles.fill}>
      <SafeAreaView style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInUp.springify().damping(16)} style={styles.cardWrap}>
            <GiftCard theme={theme} amount={amount} recipientName={name} />
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.copy}>
            <Text style={type.overline}>{copy.overline}</Text>
            <Text style={styles.title}>{copy.title}</Text>
            <Text style={type.body}>{copy.body}</Text>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(280).duration(400)} style={styles.actions}>
            {delivery === 'email' && result.emailed === false ? (
              <Notice tone="danger" title="The email didn’t go out">
                {`${result.emailError ?? 'We couldn’t send the email.'} Your gift is safe. Share the link another way.`}
              </Notice>
            ) : null}
            <ShareActions
              url={result.url}
              recipientName={name}
              onShared={markShared}
              qrFirst={delivery === 'giveaway'}
            />
            {locked && delivery !== 'giveaway' ? (
              <Notice tone="info">Don’t share the answer. Their hint travels with the link.</Notice>
            ) : (
              <Notice tone="warning">
                {delivery === 'giveaway'
                  ? 'Anyone can try. The first correct answer claims the whole gift.'
                  : 'Anyone with this link can open the gift. Share it privately.'}
              </Notice>
            )}
            <PrimaryButton label="Done" variant="ghost" onPress={() => router.dismissTo('/home')} />
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
      <Confetti colors={giftThemes[theme].confetti} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.lg, paddingTop: space.xl, width: '100%', maxWidth: 520, alignSelf: 'center' },
  cardWrap: { paddingHorizontal: space.md, marginBottom: space.xl },
  copy: { gap: space.sm, marginBottom: space.lg },
  title: { ...type.title },
  actions: { gap: space.md },
});

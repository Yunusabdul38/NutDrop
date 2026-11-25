import { useLocalSearchParams } from 'expo-router';
import { RefreshCw, Send, Undo2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { GiftCard, GiftNote } from '../../components/GiftCard';
import { GiftStatusBadge } from '../../components/GiftStatusBadge';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { ShareActions } from '../../components/ShareActions';
import { fundraiserService } from '../../core/fundraisers/fundraiser-service';
import { NutDropError } from '../../core/cashu/errors';
import { giftService } from '../../core/gifts/gift-service';
import { useAppStore } from '../../state/app-store';
import { colors, space, type } from '../../theme';
import type { Gift } from '../../types/gift';

const OUTSTANDING = ['ready', 'shared', 'unknown'];

function confirmAsync(title: string, message: string, action: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? false);
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

/** Gift record plus its share URL (only while the gift is still claimable). */
async function loadGiftView(id: string): Promise<{ gift: Gift | null; url: string | null }> {
  const gift = await giftService.getGift(id);
  const url = gift && OUTSTANDING.includes(gift.status) ? await giftService.getShareUrl(gift).catch(() => null) : null;
  return { gift, url };
}

export default function SentGift() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { refreshGifts, refreshBalance } = useAppStore();
  const [gift, setGift] = useState<Gift | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const view = await loadGiftView(id);
    setGift(view.gift);
    setUrl(view.url);
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    loadGiftView(id).then(async (view) => {
      if (cancelled) return;
      setGift(view.gift);
      setUrl(view.url);
      // Ask the mint as soon as the screen opens, so a claimed gift or giveaway shows as used up.
      const g = view.gift;
      if (g && g.delivery !== 'fundraiser' && OUTSTANDING.includes(g.status)) {
        await giftService.checkGiftStatus(g).catch(() => null);
        if (cancelled) return;
        const next = await loadGiftView(id);
        if (cancelled) return;
        setGift(next.gift);
        setUrl(next.url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!gift) return <Screen>{null}</Screen>;

  const check = async () => {
    setChecking(true);
    setError(null);
    await giftService.checkGiftStatus(gift);
    await load();
    void refreshGifts();
    setChecking(false);
  };

  const reclaim = async () => {
    const ok = await confirmAsync(
      'Take this gift back?',
      'If it hasn’t been claimed yet, the sats return to your wallet and the link stops working.',
      'Take back',
    );
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await giftService.reclaimGift(gift);
    } catch (err) {
      setError(
        err instanceof NutDropError && err.kind === 'already_spent'
          ? 'Too late — this gift has already been opened.'
          : 'We couldn’t take the gift back right now. It is still claimable.',
      );
      await giftService.checkGiftStatus(gift);
    }
    await load();
    void refreshGifts();
    void refreshBalance();
    setBusy(false);
  };

  const donation = gift.delivery === 'fundraiser';
  const deliver = async () => {
    setBusy(true);
    setError(null);
    const res = await fundraiserService.deliverDonation(gift);
    if (!res.delivered) setError(res.error ?? 'Still couldn’t deliver it.');
    await load();
    void refreshGifts();
    setBusy(false);
  };

  return (
    <Screen>
      <GiftCard {...gift} />
      <GiftNote message={gift.message} senderName={gift.senderName} style={styles.note} />
      <View style={styles.statusRow}>
        <GiftStatusBadge gift={gift} />
        <Text style={type.caption}>
          {new Date(gift.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
        </Text>
      </View>
      {gift.status === 'unknown' ? (
        <Notice tone="info">
          We can’t confirm this gift’s status right now. Try checking again when you’re online.
        </Notice>
      ) : null}
      {gift.status === 'failed' ? (
        <Notice tone="danger">This gift was not created. No sats left your wallet.</Notice>
      ) : null}
      {error ? <Notice tone="warning">{error}</Notice> : null}

      {gift.delivery === 'giveaway' ? (
        <Notice tone={gift.status === 'claimed' ? 'success' : 'info'} title="Giveaway">
          {gift.status === 'claimed'
            ? 'Someone cracked the code and claimed it. This giveaway is used up and can’t be claimed again.'
            : 'Not claimed yet. The first correct answer wins it.'}
        </Notice>
      ) : null}
      {donation ? (
        <Notice tone={gift.status === 'ready' ? 'warning' : 'info'} title="Donation">
          {gift.status === 'ready'
            ? 'This donation hasn’t reached the fundraiser yet. It is locked to the organizer, so only they can ever collect it.'
            : 'Delivered to the fundraiser. It is locked so only the organizer can collect it.'}
        </Notice>
      ) : null}

      <View style={styles.actions}>
        {donation && gift.status === 'ready' ? (
          <PrimaryButton label="Deliver donation" icon={Send} onPress={deliver} loading={busy} />
        ) : null}
        {url && !donation ? (
          <ShareActions
            url={url}
            recipientName={gift.recipientName}
            onShared={async () => {
              await giftService.markShared(gift);
              await load();
            }}
          />
        ) : null}
        {OUTSTANDING.includes(gift.status) && !donation ? (
          <>
            <PrimaryButton
              label={gift.delivery === 'giveaway' ? 'Check if it was claimed' : 'Check if it was opened'}
              icon={RefreshCw}
              variant="secondary"
              onPress={check}
              loading={checking}
            />
            <PrimaryButton label="Take gift back" icon={Undo2} variant="ghost" onPress={reclaim} loading={busy} />
          </>
        ) : null}
      </View>

      <Text style={styles.tech}>Issued by {gift.mintUrl.replace(/^https?:\/\//, '')}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: space.md },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: space.lg,
    paddingBottom: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  actions: { gap: space.sm },
  tech: { ...type.caption, textAlign: 'center', marginTop: space.xl },
});

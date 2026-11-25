import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { Confetti } from '../../components/Confetti';
import { GiftCard } from '../../components/GiftCard';
import { GiftEnvelope } from '../../components/GiftEnvelope';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { friendlyMessage, NutDropError, type CashuErrorKind } from '../../core/cashu/errors';
import { inspectToken, type PreparedReceive, type TokenInfo } from '../../core/cashu/receive-service';
import { walletService } from '../../core/cashu/wallet-service';
import { claimService } from '../../core/gifts/claim-service';
import { displayGiftAmount } from '../../core/gifts/gift-link-service';
import { secureStorage } from '../../core/security/secure-storage';
import { clearGiftFragment, useGiftLink } from '../../hooks/useGiftLink';
import { useAppStore } from '../../state/app-store';
import { colors, font, giftThemes, radius, space } from '../../theme';
import { formatSats } from '../../utils/amount';

type Phase =
  | 'closed' // envelope
  | 'revealed' // gift card + Claim
  | 'choose' // no wallet yet: claim with NutDrop vs. other wallet
  | 'external' // show token for another Cashu wallet
  | 'trust' // mint needs explicit approval
  | 'claiming'
  | 'success'
  | 'error';

/**
 * Recipient experience. Works in a plain mobile browser (web build) and in the
 * app via deep link. The amount shown comes from the token itself, not from
 * the link metadata.
 */
export default function ClaimGift() {
  const { id, devPhase } = useLocalSearchParams<{ id: string; devPhase?: Phase }>();
  const link = useGiftLink(id);
  const app = useAppStore();
  const [phase, setPhase] = useState<Phase>('closed');
  const [errorKind, setErrorKind] = useState<CashuErrorKind | null>(null);
  const [prepared, setPrepared] = useState<PreparedReceive | null>(null);
  const [received, setReceived] = useState(0);
  const [alreadyMine, setAlreadyMine] = useState(false);
  const [copied, setCopied] = useState(false);

  const info: TokenInfo | null = useMemo(() => {
    if (link.status !== 'ok') return null;
    try {
      const t = inspectToken(link.token);
      // Show what the recipient nets. The link hint can only lower the token's real value.
      return { ...t, amount: displayGiftAmount(t.amount, link.giftAmount) };
    } catch {
      return null;
    }
  }, [link]);

  // If this device already claimed this exact link, say so instead of re-claiming.
  // DEV-ONLY: the UI tour switches phases via a route param (it cannot tap).
  useEffect(() => {
    if (!__DEV__ || !devPhase) return;
    const t = setTimeout(() => setPhase(devPhase), 0);
    return () => clearTimeout(t);
  }, [devPhase]);

  useEffect(() => {
    if (app.status !== 'ready') return;
    void claimService.getLocalClaim(id).then((g) => setAlreadyMine(g?.status === 'claimed'));
  }, [app.status, id]);

  if (link.status === 'loading' || app.status === 'booting' || app.status === 'starting') {
    return (
      <Screen scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.ink} />
        </View>
      </Screen>
    );
  }

  if (link.status === 'invalid' || !info) {
    return (
      <Screen footer={<PrimaryButton label="Go to NutDrop" variant="secondary" onPress={() => router.replace('/')} />}>
        <View style={styles.center}>
          <Text style={styles.bigEmoji}>🔍</Text>
          <Text style={styles.title}>{friendlyMessage.invalid_token}</Text>
          <Text style={styles.body}>
            Ask the sender to share the full link again. Make sure nothing was cut off when copying.
          </Text>
        </View>
      </Screen>
    );
  }

  const { token, presentation } = link;
  const theme = giftThemes[presentation.theme];

  const fail = (err: unknown) => {
    const kind = err instanceof NutDropError ? err.kind : 'unknown';
    if (kind === 'untrusted_mint') {
      setPhase('trust');
      return;
    }
    setErrorKind(kind);
    setPhase('error');
  };

  /** prepare → execute. Success is only shown once Coco reports the receive finalized. */
  const runClaim = async () => {
    setPhase('claiming');
    try {
      // An earlier attempt may have succeeded before the connection dropped.
      const res =
        (await claimService.resumePendingClaim(id)) ??
        (await (async () => {
          const p = prepared ?? (await claimService.prepareClaim(token));
          setPrepared(p);
          return claimService.claimGift(id, p, presentation);
        })());
      setReceived(res.received);
      clearGiftFragment();
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      void app.refreshBalance();
      void app.refreshGifts();
      setPhase('success');
    } catch (err) {
      setPrepared(null);
      fail(err);
    }
  };

  const onClaimPressed = () => {
    if (app.status === 'ready') void runClaim();
    else setPhase('choose');
  };

  const claimWithNewWallet = async () => {
    setPhase('claiming');
    try {
      await app.createNewWallet();
      if (useAppStore.getState().status !== 'ready') throw new NutDropError('network', friendlyMessage.network);
      await runClaim();
    } catch (err) {
      fail(err);
    }
  };

  const trustAndClaim = async () => {
    setPhase('claiming');
    try {
      await walletService.trustMint(info.mintUrl);
      await runClaim();
    } catch (err) {
      fail(err);
    }
  };

  const sendThanks = async () => {
    const text = `Thank you${presentation.senderName ? `, ${presentation.senderName}` : ''}! I just opened your NutDrop gift 🎁 It made my day. ❤️`;
    try {
      if (Platform.OS === 'web') {
        const nav = globalThis.navigator as Navigator | undefined;
        if (nav?.share) await nav.share({ text });
        else await Clipboard.setStringAsync(text);
      } else await Share.share({ message: text });
    } catch {
      // cancelled
    }
  };

  // ---------- render ----------

  if (phase === 'closed') {
    return (
      <Screen background={theme.background}>
        <View style={styles.center}>
          <Text style={[styles.brand, { color: theme.accent }]}>NUTDROP</Text>
          <Text style={[styles.title, { color: theme.ink }]}>
            {presentation.recipientName ? `${presentation.recipientName}, you have a gift!` : 'You have a gift!'}
          </Text>
          <GiftEnvelope theme={presentation.theme} onOpened={() => setPhase('revealed')} />
          <Text style={[styles.body, { color: theme.ink }]}>
            {presentation.senderName ? `${presentation.senderName} thought of you.` : 'Someone thought of you.'}
          </Text>
        </View>
      </Screen>
    );
  }

  if (phase === 'success') {
    return (
      <View style={{ flex: 1 }}>
        <Screen
          background={theme.background}
          footer={
            <>
              <PrimaryButton label="View my balance" onPress={() => router.replace('/home')} />
              <PrimaryButton label="Send a thank you" variant="secondary" onPress={sendThanks} />
            </>
          }
        >
          <View style={styles.center}>
            <Animated.Text entering={ZoomIn.springify().damping(10)} style={styles.bigEmoji}>
              🎉
            </Animated.Text>
            <Animated.View entering={FadeInDown.delay(150)} style={{ alignItems: 'center' }}>
              <Text style={[styles.kicker, { color: theme.accent }]}>YOU GOT THE GIFT!</Text>
              <Text style={[styles.amount, { color: theme.ink }]}>+{formatSats(received || info.amount)} sats</Text>
              {presentation.senderName ? (
                <Text style={[styles.body, { color: theme.ink }]}>From {presentation.senderName}</Text>
              ) : null}
              <Text style={[styles.body, { color: theme.ink }]}>Your gift has been added to your wallet.</Text>
            </Animated.View>
            {!secureStorage.isHardwareBacked ? (
              <View style={{ marginTop: space.lg, width: '100%' }}>
                <Notice tone="warning" title="Keep it safe">
                  This wallet lives in your browser. Save your recovery phrase so you don’t lose your sats.
                </Notice>
                <PrimaryButton
                  label="Save recovery phrase"
                  variant="secondary"
                  onPress={() => router.push('/backup')}
                  style={{ marginTop: space.sm }}
                />
              </View>
            ) : null}
          </View>
        </Screen>
        <Confetti colors={theme.confetti} />
      </View>
    );
  }

  const card = (
    <Animated.View entering={ZoomIn.springify().damping(14).stiffness(140)}>
      <GiftCard
        theme={presentation.theme}
        amount={info.amount}
        senderName={presentation.senderName}
        recipientName={presentation.recipientName}
        message={presentation.message}
      />
    </Animated.View>
  );

  if (phase === 'revealed') {
    return (
      <Screen
        background={theme.background}
        contentStyle={styles.centered}
        footer={
          alreadyMine ? (
            <PrimaryButton label="View my balance" onPress={() => router.replace('/home')} />
          ) : (
            <PrimaryButton label="Claim gift" icon="🎁" onPress={onClaimPressed} />
          )
        }
      >
        {card}
        {alreadyMine ? (
          <View style={{ marginTop: space.md }}>
            <Notice tone="success">You already claimed this gift. It’s in your wallet.</Notice>
          </View>
        ) : null}
      </Screen>
    );
  }

  if (phase === 'choose' && Platform.OS === 'web') {
    // Milestone 1: no wallet in the browser. Hand off to the app or another Cashu wallet.
    const appUrl = `nutdrop://gift/${id}${globalThis.location?.hash ?? ''}`;
    return (
      <Screen
        footer={
          <>
            <PrimaryButton label="Open in NutDrop" onPress={() => globalThis.location.assign(appUrl)} />
            <PrimaryButton label="I have a Cashu wallet" variant="secondary" onPress={() => setPhase('external')} />
          </>
        }
      >
        <GiftCard
          theme={presentation.theme}
          amount={info.amount}
          senderName={presentation.senderName}
          recipientName={presentation.recipientName}
          compact
        />
        <Text style={styles.title}>Claim your {formatSats(info.amount)} sats</Text>
        <View style={styles.optionBox}>
          <Text style={styles.optionTitle}>📱 Open in NutDrop</Text>
          <Text style={styles.optionBody}>
            Adds the gift to your NutDrop wallet. No app yet? Install NutDrop, then open this link again.
          </Text>
        </View>
        <View style={styles.optionBox}>
          <Text style={styles.optionTitle}>🥜 Use another Cashu wallet</Text>
          <Text style={styles.optionBody}>Already use a Cashu ecash wallet? Copy the gift into it instead.</Text>
        </View>
      </Screen>
    );
  }

  if (phase === 'choose') {
    return (
      <Screen
        footer={
          <>
            <PrimaryButton label="Claim with NutDrop" onPress={claimWithNewWallet} />
            <PrimaryButton label="I have a Cashu wallet" variant="secondary" onPress={() => setPhase('external')} />
          </>
        }
      >
        <Text style={styles.title}>Where should we put your {formatSats(info.amount)} sats?</Text>
        <Text style={styles.body}>
          NutDrop will create a free wallet for you right here. No sign-up, no email. It takes a second.
        </Text>
        <View style={styles.optionBox}>
          <Text style={styles.optionTitle}>✨ Claim with NutDrop</Text>
          <Text style={styles.optionBody}>Easiest. We create a wallet on this device and add your gift to it.</Text>
        </View>
        <View style={styles.optionBox}>
          <Text style={styles.optionTitle}>🥜 Use another Cashu wallet</Text>
          <Text style={styles.optionBody}>Already use a Cashu ecash wallet? Copy the gift into it instead.</Text>
        </View>
      </Screen>
    );
  }

  if (phase === 'external') {
    return (
      <Screen
        footer={
          <>
            <PrimaryButton
              label={copied ? 'Copied! Paste it in your wallet' : 'Copy gift token'}
              onPress={async () => {
                await Clipboard.setStringAsync(token);
                setCopied(true);
              }}
            />
            <PrimaryButton label="Back" variant="ghost" onPress={() => setPhase('choose')} />
          </>
        }
      >
        <Text style={styles.title}>Receive in your Cashu wallet</Text>
        <Text style={styles.body}>
          Copy the gift token and paste it into your wallet’s “Receive ecash” screen. The sender included a little extra
          to cover the mint’s claim fee.
        </Text>
        <View style={styles.tech}>
          <Text style={styles.techLabel}>Mint</Text>
          <Text style={styles.techValue} selectable>
            {info.mintUrl}
          </Text>
          <Text style={styles.techLabel}>Amount</Text>
          <Text style={styles.techValue}>{formatSats(info.amount)} sats</Text>
        </View>
        <Notice tone="warning" title="This token is cash">
          Anyone who gets the token can spend it. Paste it straight into your wallet and don’t share it.
        </Notice>
      </Screen>
    );
  }

  if (phase === 'trust') {
    return (
      <Screen
        footer={
          <>
            <PrimaryButton label="Trust this mint and claim" onPress={trustAndClaim} />
            <PrimaryButton label="Not now" variant="ghost" onPress={() => setPhase('revealed')} />
          </>
        }
      >
        <Text style={styles.title}>One quick check</Text>
        <Text style={styles.body}>{friendlyMessage.untrusted_mint}</Text>
        <View style={styles.tech}>
          <Text style={styles.techLabel}>Gift provider (mint)</Text>
          <Text style={styles.techValue} selectable>
            {info.mintUrl}
          </Text>
        </View>
        <Notice tone="info">
          A mint is the service that issues this digital cash. Your sats are only as reliable as the mint that issued
          them. Only continue if you trust the sender.
        </Notice>
      </Screen>
    );
  }

  if (phase === 'claiming') {
    return (
      <Screen background={theme.background} scroll={false}>
        <View style={styles.center}>
          {card}
          <View style={styles.claimingRow}>
            <ActivityIndicator color={theme.ink} />
            <Text style={[styles.body, { color: theme.ink, marginTop: 0 }]}>Adding your gift to your wallet…</Text>
          </View>
        </View>
      </Screen>
    );
  }

  // error
  const kind = errorKind ?? 'unknown';
  const retryable = kind === 'network' || kind === 'mint_unavailable' || kind === 'unknown';
  return (
    <Screen
      footer={
        <>
          {retryable ? <PrimaryButton label="Try again" onPress={runClaim} /> : null}
          <PrimaryButton label="Go to NutDrop" variant="secondary" onPress={() => router.replace('/')} />
        </>
      }
    >
      <View style={styles.center}>
        <Text style={styles.bigEmoji}>{kind === 'already_spent' ? '📭' : '😕'}</Text>
        <Text style={styles.title}>{friendlyMessage[kind]}</Text>
        {kind === 'already_spent' ? (
          <Text style={styles.body}>
            Someone already opened this gift. If that wasn’t you, ask the sender to check.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingVertical: space.lg },
  brand: { ...font.label, letterSpacing: 4 },
  title: { ...font.title, color: colors.ink, textAlign: 'center', marginTop: space.sm },
  body: { ...font.body, color: colors.inkSoft, textAlign: 'center', marginTop: space.sm },
  kicker: { ...font.label, letterSpacing: 2 },
  amount: { ...font.display, marginTop: space.sm },
  bigEmoji: { fontSize: 80 },
  optionBox: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md, marginTop: space.md, gap: 4 },
  optionTitle: { ...font.heading, color: colors.ink },
  optionBody: { ...font.body, color: colors.inkSoft },
  tech: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md, marginVertical: space.md, gap: 4 },
  techLabel: { ...font.small, color: colors.inkMuted },
  techValue: { ...font.body, color: colors.ink, marginBottom: space.sm },
  claimingRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center', marginTop: space.lg },
});

import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  ChevronRight,
  CircleAlert,
  Copy,
  HandHeart,
  Heart,
  KeyRound,
  LockKeyhole,
  Landmark,
  MailOpen,
  RefreshCw,
  Smartphone,
  Sparkles,
  Unlink,
  WalletCards,
  WifiOff,
  type LucideIcon,
} from 'lucide-react-native';
import { ActivityIndicator, Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { Confetti } from '../../components/Confetti';
import { GiftCard, GiftNote } from '../../components/GiftCard';
import { GiftEnvelope } from '../../components/GiftEnvelope';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { friendlyMessage, NutDropError, type CashuErrorKind } from '../../core/cashu/errors';
import { inspectToken, type PreparedReceive, type TokenInfo } from '../../core/cashu/receive-service';
import { walletService } from '../../core/cashu/wallet-service';
import { claimService } from '../../core/gifts/claim-service';
import { displayGiftAmount } from '../../core/gifts/gift-link-service';
import { unlockToken, type GiftLock } from '../../core/gifts/gift-lock';
import { secureStorage } from '../../core/security/secure-storage';
import { clearGiftFragment, useGiftLink } from '../../hooks/useGiftLink';
import { useAppStore } from '../../state/app-store';
import { useDraftStore } from '../../state/draft-store';
import { colors, fonts, giftThemes, radius, space, type } from '../../theme';
import { formatSats } from '../../utils/amount';

type Phase =
  | 'closed' // envelope
  | 'locked' // code-locked: answer the question to unlock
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
  const { id, devPhase, devAutoOpen, devSlowMo } = useLocalSearchParams<{
    id: string;
    devPhase?: Phase;
    devAutoOpen?: string;
    devSlowMo?: string;
  }>();
  const link = useGiftLink(id);
  const app = useAppStore();
  const [phase, setPhase] = useState<Phase>('closed');
  const [errorKind, setErrorKind] = useState<CashuErrorKind | null>(null);
  const [prepared, setPrepared] = useState<PreparedReceive | null>(null);
  const [received, setReceived] = useState(0);
  const [alreadyMine, setAlreadyMine] = useState(false);
  const [copied, setCopied] = useState(false);
  /** Token recovered from a code-locked link after the right answer. */
  const [unlockedToken, setUnlockedToken] = useState<string | null>(null);

  const linkToken = link.status === 'ok' ? (link.token ?? unlockedToken) : null;
  const info: TokenInfo | null = useMemo(() => {
    if (link.status !== 'ok' || !linkToken) return null;
    try {
      const t = inspectToken(linkToken);
      // Show what the recipient nets. The link hint can only lower the token's real value.
      return { ...t, amount: displayGiftAmount(t.amount, link.giftAmount) };
    } catch {
      return null;
    }
  }, [link, linkToken]);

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
      <Screen scroll={false} contentStyle={styles.centered}>
        <ActivityIndicator color={colors.ink} />
      </Screen>
    );
  }

  // A locked link has no token until unlocked; it is only invalid if its token, once known, is bad.
  if (link.status === 'invalid' || (linkToken && !info)) {
    return (
      <Screen
        contentStyle={styles.centered}
        footer={<PrimaryButton label="Go to NutDrop" variant="ghost" onPress={() => router.replace('/')} />}
      >
        <View style={styles.errorBlock}>
          <View style={styles.iconBadge}>
            <Unlink size={26} color={colors.ink} strokeWidth={1.8} />
          </View>
          <Text style={[styles.heading, styles.centerText]}>{friendlyMessage.invalid_token}</Text>
          <Text style={[type.body, styles.centerText]}>
            Ask the sender to share the full link again. Make sure nothing was cut off when copying.
          </Text>
        </View>
      </Screen>
    );
  }

  const { presentation, lock } = link;
  const token = linkToken ?? '';
  const isLocked = !!lock && !unlockedToken;
  const shownAmount = info?.amount ?? link.giftAmount ?? 0;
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
      if (!info) throw new NutDropError('invalid_token', friendlyMessage.invalid_token);
      await walletService.trustMint(info.mintUrl);
      await runClaim();
    } catch (err) {
      fail(err);
    }
  };

  /** Start a new gift with what was just received: kindness, forwarded. */
  const passItOn = () => {
    const draft = useDraftStore.getState();
    draft.reset();
    draft.set({
      amount: received || shownAmount,
      theme: 'support',
      message: 'Someone was kind to me, so I’m passing it on.',
    });
    router.replace('/home');
    router.push('/send/amount');
  };

  const sendThanks = async () => {
    const text = `Thank you${presentation.senderName ? `, ${presentation.senderName}` : ''}! I just opened your NutDrop gift. It made my day.`;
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

  const page = theme.page;
  const cardEl = (
    <GiftCard
      theme={presentation.theme}
      amount={shownAmount}
      senderName={presentation.senderName}
      recipientName={presentation.recipientName}
    />
  );

  if (phase === 'locked' && lock) {
    return (
      <Screen background={page}>
        <UnlockPanel
          lock={lock}
          card={cardEl}
          onUnlocked={(t) => {
            setUnlockedToken(t);
            setPhase('revealed');
          }}
        />
      </Screen>
    );
  }

  if (phase === 'closed') {
    return (
      <Screen background={page} contentStyle={styles.centered}>
        <Animated.View
          // Web: skip the entrance on first paint so the headline is never caught half-faded.
          entering={Platform.OS === 'web' ? undefined : FadeInDown.duration(500)}
          style={styles.intro}
        >
          <Text style={[type.overline, { color: colors.ink2 }]}>
            {presentation.senderName ? `A gift from ${presentation.senderName}` : 'You received a gift'}
          </Text>
          <Text style={styles.closedTitle}>
            {presentation.recipientName
              ? `${presentation.recipientName}, something’s waiting for you.`
              : 'Something’s waiting for you.'}
          </Text>
        </Animated.View>
        <GiftEnvelope
          theme={presentation.theme}
          onOpened={() => setPhase(isLocked ? 'locked' : 'revealed')}
          autoOpenAfterMs={__DEV__ && devAutoOpen ? Number(devAutoOpen) : undefined}
          slowMotion={__DEV__ && devSlowMo ? Number(devSlowMo) : undefined}
        />
      </Screen>
    );
  }

  if (phase === 'success') {
    return (
      <View style={styles.flex}>
        <Screen
          background={page}
          contentStyle={styles.centered}
          footer={
            <>
              <PrimaryButton label="Say thank you" icon={Heart} onPress={sendThanks} />
              {Platform.OS !== 'web' ? (
                <PrimaryButton label="Pass it on" icon={HandHeart} variant="secondary" onPress={passItOn} />
              ) : null}
              <PrimaryButton label="Go to my wallet" variant="ghost" onPress={() => router.replace('/home')} />
            </>
          }
        >
          <View style={styles.successBlock}>
            <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.successIcon}>
              <Check size={30} color={colors.paper} strokeWidth={2.6} />
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.successCopy}>
              <Text style={type.overline}>Received</Text>
              <View style={styles.amountRow}>
                <Text style={styles.successAmount}>+{formatSats(received || shownAmount)}</Text>
                <Text style={styles.successUnit}>sats</Text>
              </View>
              <Text style={[type.body, styles.centerText]}>
                {presentation.senderName
                  ? `${presentation.senderName}’s gift is now in your wallet.`
                  : 'Your gift is now in your wallet.'}
              </Text>
            </Animated.View>
          </View>
          {!secureStorage.isHardwareBacked ? (
            <Notice tone="warning" title="Keep it safe">
              This wallet lives in your browser. Save your recovery phrase so you don’t lose your sats.
            </Notice>
          ) : null}
        </Screen>
        <Confetti colors={theme.confetti} />
      </View>
    );
  }

  if (phase === 'revealed') {
    return (
      <Screen
        background={page}
        contentStyle={styles.centered}
        footer={
          alreadyMine ? (
            <PrimaryButton label="Go to my wallet" onPress={() => router.replace('/home')} />
          ) : (
            <>
              <PrimaryButton
                label={`Claim ${formatSats(shownAmount)} sats`}
                icon={ArrowDownToLine}
                onPress={onClaimPressed}
              />
              <Text style={[type.caption, styles.centerText]}>Free to claim. No sign-up.</Text>
            </>
          )
        }
      >
        <Animated.View entering={ZoomIn.springify().damping(15).stiffness(130)}>{cardEl}</Animated.View>
        <Animated.View entering={FadeInDown.delay(250).duration(400)}>
          <GiftNote message={presentation.message} senderName={presentation.senderName} style={styles.note} />
        </Animated.View>
        {alreadyMine ? (
          <View style={styles.noteGap}>
            <Notice tone="success">You already claimed this gift. It’s in your wallet.</Notice>
          </View>
        ) : null}
      </Screen>
    );
  }

  if (phase === 'choose') {
    const web = Platform.OS === 'web';
    const appUrl = `nutdrop://gift/${id}${globalThis.location?.hash ?? ''}`;
    return (
      <Screen background={page}>
        <View style={styles.chooseCard}>{cardEl}</View>
        <Text style={styles.heading}>Where should it go?</Text>
        <Text style={[type.body, styles.lead]}>
          {web
            ? 'Open the gift in the NutDrop app, or move it into a Cashu wallet you already use.'
            : 'We’ll set up a free wallet on this phone. No sign-up, no email.'}
        </Text>
        <OptionRow
          icon={web ? Smartphone : Sparkles}
          title={web ? 'Open in NutDrop' : 'Claim with NutDrop'}
          body={web ? 'Install the app, then open this link again.' : 'Easiest. Takes a second.'}
          onPress={web ? () => globalThis.location.assign(appUrl) : claimWithNewWallet}
          primary
        />
        <OptionRow
          icon={WalletCards}
          title="I have a Cashu wallet"
          body="Copy the gift into the wallet you already use."
          onPress={() => setPhase('external')}
        />
      </Screen>
    );
  }

  if (phase === 'external') {
    return (
      <Screen
        footer={
          <>
            <PrimaryButton
              label={copied ? 'Copied — paste it in your wallet' : 'Copy gift token'}
              icon={copied ? Check : Copy}
              onPress={async () => {
                await Clipboard.setStringAsync(token);
                setCopied(true);
              }}
            />
            <PrimaryButton label="Back" variant="ghost" onPress={() => setPhase('choose')} />
          </>
        }
      >
        <Text style={styles.heading}>Move it to your Cashu wallet</Text>
        <View style={styles.steps}>
          {[
            'Copy the gift token below.',
            'Open your Cashu wallet and choose Receive.',
            'Paste the token and confirm.',
          ].map((s, i) => (
            <View key={i} style={styles.step}>
              <Text style={styles.stepNum}>{i + 1}</Text>
              <Text style={[type.body, styles.flex]}>{s}</Text>
            </View>
          ))}
        </View>
        <View style={styles.panel}>
          <Detail label="Amount" value={`${formatSats(shownAmount)} sats`} />
          <Detail label="Issued by" value={(info?.mintUrl ?? '').replace(/^https?:\/\//, '')} />
        </View>
        <Notice tone="warning" title="The token is cash">
          Anyone who gets it can spend it. Paste it straight into your wallet and don’t share it.
        </Notice>
      </Screen>
    );
  }

  if (phase === 'trust') {
    return (
      <Screen
        footer={
          <>
            <PrimaryButton label="Accept and claim" icon={Check} onPress={trustAndClaim} />
            <PrimaryButton label="Not now" variant="ghost" onPress={() => setPhase('revealed')} />
          </>
        }
      >
        <View style={styles.iconBadge}>
          <Landmark size={24} color={colors.ink} strokeWidth={1.8} />
        </View>
        <Text style={styles.heading}>Accept this gift provider?</Text>
        <Text style={[type.body, styles.lead]}>
          This gift was issued by a mint you haven’t used before. A mint is the service behind this digital cash, so
          only continue if you trust the sender.
        </Text>
        <View style={styles.panel}>
          <Detail label="Mint" value={(info?.mintUrl ?? '').replace(/^https?:\/\//, '')} />
        </View>
      </Screen>
    );
  }

  if (phase === 'claiming') {
    return (
      <Screen background={page} scroll={false} contentStyle={styles.centered}>
        {cardEl}
        <View style={styles.claimingRow}>
          <ActivityIndicator color={colors.ink} />
          <Text style={type.label}>Adding it to your wallet…</Text>
        </View>
      </Screen>
    );
  }

  // error
  const kind = errorKind ?? 'unknown';
  const retryable = kind === 'network' || kind === 'mint_unavailable' || kind === 'unknown';
  const ErrorIcon = kind === 'already_spent' ? MailOpen : kind === 'network' ? WifiOff : CircleAlert;
  return (
    <Screen
      contentStyle={styles.centered}
      footer={
        <>
          {retryable ? <PrimaryButton label="Try again" icon={RefreshCw} onPress={runClaim} /> : null}
          <PrimaryButton label="Go to NutDrop" variant="ghost" onPress={() => router.replace('/')} />
        </>
      }
    >
      <View style={styles.errorBlock}>
        <View style={styles.iconBadge}>
          <ErrorIcon size={26} color={colors.ink} strokeWidth={1.8} />
        </View>
        <Text style={[styles.heading, styles.centerText]}>{friendlyMessage[kind]}</Text>
        {kind === 'already_spent' ? (
          <Text style={[type.body, styles.centerText]}>
            Someone already opened this gift. If that wasn’t you, let the sender know.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

function OptionRow({
  icon: Icon,
  title,
  body,
  onPress,
  primary,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.option, primary && styles.optionPrimary, pressed && styles.optionPressed]}
    >
      <View style={[styles.optionIcon, primary && styles.optionIconPrimary]}>
        <Icon size={20} color={primary ? colors.paper : colors.ink} strokeWidth={1.8} />
      </View>
      <View style={styles.flex}>
        <Text style={type.label}>{title}</Text>
        <Text style={type.caption}>{body}</Text>
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={type.caption}>{label}</Text>
      <Text style={styles.detailValue} selectable>
        {value}
      </Text>
    </View>
  );
}

/** Code-locked gift: show the hint, take an answer, decrypt on the device. */
function UnlockPanel({
  lock,
  card,
  onUnlocked,
}: {
  lock: GiftLock;
  card: React.ReactNode;
  onUnlocked: (token: string) => void;
}) {
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(0);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  const giveaway = lock.m === 'giveaway';

  const tryUnlock = async () => {
    if (!answer.trim() || busy) return;
    setBusy(true);
    const token = await unlockToken(lock, answer);
    setBusy(false);
    if (token) {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onUnlocked(token);
      return;
    }
    setWrong((n) => n + 1);
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    shake.set(
      withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 50 }),
        withTiming(-6, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      ),
    );
  };

  return (
    <View style={styles.unlock}>
      <View style={styles.lockedCard}>
        {card}
        <View style={styles.lockBadge}>
          <LockKeyhole size={16} color={colors.paper} strokeWidth={2.2} />
          <Text style={styles.lockBadgeText}>{giveaway ? 'Giveaway' : 'Locked'}</Text>
        </View>
      </View>
      <Text style={styles.heading}>{giveaway ? 'Crack the code to win it' : 'Answer to unlock'}</Text>
      {lock.h ? (
        <View style={styles.hintBox}>
          <Text style={type.overline}>Hint</Text>
          <Text style={styles.hintText}>{lock.h}</Text>
        </View>
      ) : null}
      <Animated.View style={shakeStyle}>
        <TextInput
          value={answer}
          onChangeText={setAnswer}
          placeholder="Your answer"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={tryUnlock}
          style={[styles.answer, wrong > 0 && styles.answerWrong]}
          accessibilityLabel="Your answer"
        />
      </Animated.View>
      {busy ? (
        <Text style={[type.caption, styles.centerText]} accessibilityLiveRegion="polite">
          This takes a few seconds. It’s what keeps guessers out.
        </Text>
      ) : null}
      {wrong > 0 ? (
        <Text style={styles.wrongText} accessibilityLiveRegion="polite">
          Not quite. Try again{wrong > 2 ? ' — case and spaces don’t matter' : ''}.
        </Text>
      ) : null}
      <PrimaryButton
        label={busy ? 'Checking your answer…' : 'Unlock'}
        icon={KeyRound}
        onPress={tryUnlock}
        loading={busy}
      />
      <Text style={[type.caption, styles.centerText]}>
        {giveaway
          ? 'Anyone with this link can try. The first correct answer claims it.'
          : 'Your answer is checked on this device. Nothing is sent anywhere.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  unlock: { gap: space.md },
  lockedCard: { marginBottom: space.sm },
  lockBadge: {
    position: 'absolute',
    top: -10,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  lockBadgeText: { fontFamily: fonts.sansSemibold, fontSize: 13, color: colors.paper },
  hintBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: space.md,
    gap: 4,
  },
  hintText: { fontFamily: fonts.serifItalic, fontSize: 21, lineHeight: 27, color: colors.ink },
  answer: {
    fontFamily: fonts.sansSemibold,
    fontSize: 18,
    color: colors.ink,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.ink,
    paddingHorizontal: space.md,
    paddingVertical: 15,
  },
  answerWrong: { borderColor: colors.danger },
  wrongText: { fontFamily: fonts.sansSemibold, fontSize: 14, color: colors.danger, marginTop: -space.xs },
  flex: { flex: 1 },
  centered: { justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  intro: { gap: space.sm, marginBottom: space.xl },
  closedTitle: { ...type.display, fontSize: 40, lineHeight: 44 },
  note: { marginTop: space.md },
  noteGap: { marginTop: space.md },
  successBlock: { alignItems: 'center', gap: space.lg },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.positive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successCopy: { alignItems: 'center', gap: space.xs },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  successAmount: { fontFamily: fonts.serif, fontSize: 72, lineHeight: 78, letterSpacing: -1.5, color: colors.ink },
  successUnit: { fontFamily: fonts.sansSemibold, fontSize: 18, color: colors.ink2 },
  chooseCard: { width: '62%', alignSelf: 'center', marginBottom: space.xl, transform: [{ rotate: '-3deg' }] },
  heading: { ...type.title, fontSize: 30, lineHeight: 34, marginBottom: space.sm },
  lead: { marginBottom: space.lg },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: space.sm,
  },
  optionPrimary: { borderColor: colors.ink },
  optionPressed: { backgroundColor: colors.sunk },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.sunk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconPrimary: { backgroundColor: colors.ink },
  steps: { gap: space.md, marginVertical: space.lg },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepNum: {
    fontFamily: fonts.serif,
    fontSize: 22,
    lineHeight: 24,
    color: colors.ink,
    width: 22,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    paddingHorizontal: space.md,
    marginBottom: space.md,
  },
  detail: { paddingVertical: 12, gap: 2 },
  detailValue: { ...type.bodyStrong },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.sunk,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  errorBlock: { alignItems: 'center' },
  claimingRow: {
    flexDirection: 'row',
    gap: space.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.xl,
  },
});

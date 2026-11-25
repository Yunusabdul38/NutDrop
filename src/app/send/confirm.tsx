import { router } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { GiftCard } from '../../components/GiftCard';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { StepHeader } from '../../components/StepHeader';
import { NutDropError } from '../../core/cashu/errors';
import { sendService, type PreparedSend } from '../../core/cashu/send-service';
import { walletService } from '../../core/cashu/wallet-service';
import { sendGiftEmail } from '../../core/gifts/email-service';
import { giftService } from '../../core/gifts/gift-service';
import { useAppStore } from '../../state/app-store';
import { effectiveSender, isLocked, useDraftStore } from '../../state/draft-store';
import { colors, fonts, giftThemes, radius, space, type } from '../../theme';
import type { GiftTheme } from '../../types/gift';
import { satsLabel } from '../../utils/amount';

type Phase = 'preparing' | 'review' | 'creating' | 'error';

/**
 * Review & confirm. On mount we PREPARE the Cashu send (reserves proofs and
 * gets the real fee from the SDK). Nothing is spent until the user confirms.
 * Leaving the screen without confirming releases the reserved proofs.
 */
export default function Confirm() {
  const draft = useDraftStore();
  const { refreshBalance, refreshGifts } = useAppStore();
  const [phase, setPhase] = useState<Phase>('preparing');
  const [prepared, setPrepared] = useState<PreparedSend | null>(null);
  const [error, setError] = useState<string | null>(null);
  const preparedRef = useRef<PreparedSend | null>(null);
  const executedRef = useRef(false);
  const mintUrl = walletService.getMintUrl();

  useEffect(() => {
    let cancelled = false;
    sendService
      .prepare(mintUrl, draft.amount)
      .then((p) => {
        if (cancelled) {
          void sendService.cancel(p.operationId);
          return;
        }
        preparedRef.current = p;
        setPrepared(p);
        setPhase('review');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof NutDropError ? err.message : 'We could not prepare your gift.');
        setPhase('error');
      });
    return () => {
      cancelled = true;
      if (preparedRef.current && !executedRef.current) void sendService.cancel(preparedRef.current.operationId);
    };
    // Prepare once per visit to this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirm = async () => {
    if (!prepared) return;
    executedRef.current = true;
    setPhase('creating');
    try {
      const locked = isLocked(draft);
      const { gift, url } = await giftService.createGift(
        prepared,
        {
          theme: draft.theme,
          senderName: effectiveSender(draft),
          recipientName: draft.recipientName,
          message: draft.message,
        },
        {
          delivery: draft.delivery,
          recipientEmail: draft.delivery === 'email' ? draft.recipientEmail : undefined,
          lock: locked
            ? {
                answer: draft.lockAnswer,
                hint: draft.lockHint,
                mode: draft.delivery === 'giveaway' ? 'giveaway' : 'private',
              }
            : undefined,
        },
      );
      // Email delivery happens after the gift exists; a failed email never undoes the gift.
      let emailed: boolean | undefined;
      let emailError: string | undefined;
      if (draft.delivery === 'email') {
        const res = await sendGiftEmail({
          to: draft.recipientEmail.trim(),
          giftUrl: url,
          theme: draft.theme,
          amount: gift.amount,
          senderName: effectiveSender(draft),
          recipientName: draft.recipientName.trim() || undefined,
          message: draft.message.trim() || undefined,
          locked,
          hint: locked ? draft.lockHint.trim() || undefined : undefined,
        });
        emailed = res.ok;
        if (res.ok) await giftService.markShared(gift);
        else emailError = res.message;
      }
      draft.set({ result: { giftId: gift.id, url, emailed, emailError }, prepared: null, lockAnswer: '' });
      void refreshBalance();
      void refreshGifts();
      router.replace('/send/success');
    } catch (err) {
      setError(err instanceof NutDropError ? err.message : 'Your gift was not created. No sats were sent.');
      setPhase('error');
      void refreshBalance();
      void refreshGifts();
    }
  };

  const t = giftThemes[draft.theme];

  if (phase === 'creating') {
    return (
      <Screen scroll={false} edges={['bottom']}>
        <View style={styles.center}>
          <Sealing theme={draft.theme} amount={draft.amount} recipientName={draft.recipientName.trim() || undefined} />
          <Text style={styles.sealingTitle}>Sealing your gift…</Text>
          <Text style={type.caption}>This takes a moment. Please keep the app open.</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      edges={['bottom']}
      footer={
        phase === 'review' ? (
          <PrimaryButton label="Confirm and send" icon={Lock} onPress={confirm} />
        ) : phase === 'error' ? (
          <PrimaryButton label="Go back" variant="secondary" onPress={() => router.back()} />
        ) : (
          <PrimaryButton label="Calculating fees" onPress={() => {}} loading />
        )
      }
    >
      <StepHeader step={6} title="Review" />

      <View style={styles.mini}>
        <View style={styles.miniCard}>
          <GiftCard theme={draft.theme} amount={draft.amount} recipientName={draft.recipientName.trim() || undefined} />
        </View>
        <View style={styles.miniMeta}>
          <Text style={type.overline}>{t.label}</Text>
          <Text style={styles.miniTo} numberOfLines={1}>
            {draft.recipientName.trim() ? `For ${draft.recipientName.trim()}` : 'For someone special'}
          </Text>
          {draft.message.trim() ? (
            <Text style={styles.miniMsg} numberOfLines={2}>
              “{draft.message.trim()}”
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.receipt}>
        <Row label="Gift" value={satsLabel(draft.amount)} />
        <Row
          label="Fees"
          value={phase === 'preparing' ? '…' : prepared ? satsLabel(prepared.sendFee + prepared.recipientFee) : '—'}
        />
        <View style={styles.rule} />
        <View style={styles.totalRow}>
          <Text style={type.label}>Total</Text>
          <Text style={styles.total}>{prepared ? satsLabel(prepared.totalDeducted) : '…'}</Text>
        </View>
        <Text style={[type.caption, styles.mint]}>{deliveryLine(draft)}</Text>
      </View>

      {prepared && prepared.sendFee + prepared.recipientFee > 0 ? (
        <Notice tone="info" title="You cover every fee">
          {feeExplanation(prepared, draft.recipientName.trim())}
        </Notice>
      ) : null}
      {phase === 'error' && error ? <Notice tone="danger">{error}</Notice> : null}
      {phase === 'review' ? (
        <View style={styles.gap}>
          <Notice tone="warning" title="The link is the gift">
            Anyone with the link can open it. Send it privately — don’t post it publicly.
          </Notice>
        </View>
      ) : null}
    </Screen>
  );
}

/** Card gently breathing while the Cashu send executes. */
function Sealing({ theme, amount, recipientName }: { theme: GiftTheme; amount: number; recipientName?: string }) {
  const pulse = useSharedValue(1);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (reduceMotion) return;
    pulse.set(withRepeat(withSequence(withTiming(0.97, { duration: 700 }), withTiming(1, { duration: 700 })), -1));
  }, [pulse, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));
  return (
    <Animated.View style={[styles.sealCard, style]}>
      <GiftCard theme={theme} amount={amount} recipientName={recipientName} />
    </Animated.View>
  );
}

/** One line on how the gift will arrive. */
function deliveryLine(d: Parameters<typeof isLocked>[0] & { recipientEmail: string }): string {
  const lock = isLocked(d) ? ', locked with your secret answer' : '';
  if (d.delivery === 'email') return `Emailed to ${d.recipientEmail.trim()}${lock}`;
  if (d.delivery === 'giveaway') return 'Giveaway: first correct answer wins';
  return `Shared as a link${lock}`;
}

/** Explain only the fees that actually apply. */
function feeExplanation(p: PreparedSend, recipient: string): string {
  const parts = [
    p.sendFee > 0 ? `${satsLabel(p.sendFee)} to wrap this gift` : null,
    p.recipientFee > 0 ? `${satsLabel(p.recipientFee)} when it’s opened` : null,
  ].filter(Boolean);
  const who = recipient || 'they';
  const verb = recipient ? 'gets' : 'get';
  const pay = parts.length > 1 ? 'You pay both' : 'You pay it';
  return `The mint charges ${parts.join(' and ')}. ${pay}, so ${who} ${verb} the full ${satsLabel(p.giftAmount)}.`;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  sealCard: { width: '86%', marginBottom: space.xl },
  sealingTitle: { ...type.title, fontSize: 28 },
  mini: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg },
  miniCard: { width: 118 },
  miniMeta: { flex: 1, gap: 3 },
  miniTo: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  miniMsg: { fontFamily: fonts.serifItalic, fontSize: 15, lineHeight: 20, color: colors.ink2 },
  receipt: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: space.lg,
    gap: space.md,
    marginBottom: space.md,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  rowLabel: { ...type.body, color: colors.ink2 },
  rowValue: { ...type.bodyStrong, flexShrink: 1, textAlign: 'right' },
  rule: { height: 1, backgroundColor: colors.ink, opacity: 0.85 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  total: { fontFamily: fonts.serif, fontSize: 34, color: colors.ink },
  mint: { marginTop: -space.xs },
  gap: { marginTop: space.sm },
});

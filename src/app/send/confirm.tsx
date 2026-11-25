import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Notice } from '../../components/Notice';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { NutDropError } from '../../core/cashu/errors';
import { sendService, type PreparedSend } from '../../core/cashu/send-service';
import { walletService } from '../../core/cashu/wallet-service';
import { giftService } from '../../core/gifts/gift-service';
import { useAppStore } from '../../state/app-store';
import { useDraftStore } from '../../state/draft-store';
import { colors, font, giftThemes, radius, space } from '../../theme';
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
      const { gift, url } = await giftService.createGift(prepared, {
        theme: draft.theme,
        senderName: draft.senderName,
        recipientName: draft.recipientName,
        message: draft.message,
      });
      draft.set({ result: { giftId: gift.id, url }, prepared: null });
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

  if (phase === 'creating') {
    return (
      <Screen scroll={false}>
        <View style={styles.center}>
          <Text style={{ fontSize: 64 }}>🎁</Text>
          <Text style={styles.title}>Preparing your gift…</Text>
          <ActivityIndicator color={colors.ink} />
        </View>
      </Screen>
    );
  }

  const t = giftThemes[draft.theme];
  return (
    <Screen
      footer={
        phase === 'review' ? (
          <PrimaryButton label="Confirm and create gift" onPress={confirm} />
        ) : phase === 'error' ? (
          <PrimaryButton label="Go back" variant="secondary" onPress={() => router.back()} />
        ) : null
      }
    >
      <Text style={styles.title}>Review your gift</Text>

      <View style={styles.card}>
        <Row label="Gift amount" value={satsLabel(draft.amount)} />
        <Row
          label="Fees"
          value={
            phase === 'preparing' ? '…' : prepared ? satsLabel(prepared.sendFee + prepared.recipientFee) : '—'
          }
        />
        <View style={styles.divider} />
        <Row
          label="Total deducted"
          value={prepared ? satsLabel(prepared.totalDeducted) : '…'}
          strong
        />
      </View>

      <View style={styles.card}>
        <Row label="Recipient" value={draft.recipientName.trim() || '—'} />
        <Row label="Gift type" value={`${t.emoji} ${t.label}`} />
        {draft.message.trim() ? (
          <View style={{ gap: 4 }}>
            <Text style={styles.rowLabel}>Message</Text>
            <Text style={styles.message}>“{draft.message.trim()}”</Text>
          </View>
        ) : null}
        <Row label="Mint" value={mintUrl.replace(/^https?:\/\//, '')} />
      </View>

      {prepared && prepared.sendFee + prepared.recipientFee > 0 ? (
        <Notice tone="info" title="You cover all the fees">{feeExplanation(prepared, draft.recipientName.trim())}</Notice>
      ) : null}
      {phase === 'error' && error ? <Notice tone="danger">{error}</Notice> : null}
      {phase === 'review' ? (
        <Notice tone="warning" title="Treat the link like cash">
          Anyone who has the gift link can claim it. Send it privately — don’t post it publicly.
        </Notice>
      ) : null}
    </Screen>
  );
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

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, strong && styles.strong]}>{label}</Text>
      <Text style={[styles.rowValue, strong && styles.strong]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  title: { ...font.title, color: colors.ink, marginBottom: space.md },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md, gap: space.md, marginBottom: space.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  rowLabel: { ...font.body, color: colors.inkSoft },
  rowValue: { ...font.body, color: colors.ink, flexShrink: 1, textAlign: 'right' },
  strong: { fontWeight: '800', color: colors.ink },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  message: { ...font.body, color: colors.ink, fontStyle: 'italic' },
});

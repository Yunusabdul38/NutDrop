import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, HandHeart, RefreshCw } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Confetti } from '../../../components/Confetti';
import { FundraiserCard } from '../../../components/FundraiserCard';
import { Keypad } from '../../../components/Keypad';
import { Notice } from '../../../components/Notice';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { Screen } from '../../../components/Screen';
import { NutDropError } from '../../../core/cashu/errors';
import { sendService, type PreparedSend } from '../../../core/cashu/send-service';
import { ApiError, type PublicFundraiser } from '../../../core/fundraisers/fundraiser-api';
import { fundraiserService } from '../../../core/fundraisers/fundraiser-service';
import { useAppStore } from '../../../state/app-store';
import { useDraftStore } from '../../../state/draft-store';
import type { Gift } from '../../../types/gift';
import { colors, fonts, giftThemes, radius, space, type } from '../../../theme';
import { amountErrorMessage, formatSats, MAX_GIFT_SATS, satsLabel, validateGiftAmount } from '../../../utils/amount';

type Phase = 'amount' | 'details' | 'preparing' | 'review' | 'sending' | 'done' | 'undelivered' | 'error';
const PRESETS = [21, 100, 210, 1_000];

/** Donate to a fundraiser: amount → name/message → review (real fees) → send, locked to the organizer's key. */
export default function Donate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { balance, refreshBalance, refreshGifts } = useAppStore();
  const savedName = useDraftStore((s) => s.senderName);
  const spendable = balance?.spendable ?? 0;

  const [f, setF] = useState<PublicFundraiser | null>(null);
  const [phase, setPhase] = useState<Phase>('amount');
  const [digits, setDigits] = useState('');
  const [name, setName] = useState(savedName);
  const [anonymous, setAnonymous] = useState(false);
  const [message, setMessage] = useState('');
  const [prepared, setPrepared] = useState<PreparedSend | null>(null);
  const [gift, setGift] = useState<Gift | null>(null);
  const [error, setError] = useState<string | null>(null);
  const preparedRef = useRef<PreparedSend | null>(null);
  const executedRef = useRef(false);

  useEffect(() => {
    void fundraiserService.get(id).then(setF, () => setError('Couldn’t load this fundraiser.'));
  }, [id]);

  // Leaving before donating releases the reserved sats.
  useEffect(
    () => () => {
      if (preparedRef.current && !executedRef.current) void sendService.cancel(preparedRef.current.operationId);
    },
    [],
  );

  const validation = validateGiftAmount(digits, spendable);
  const amount = digits ? Number(digits) : 0;

  const onKey = (k: string) => {
    if (k === 'clear') return setDigits('');
    if (k === 'del') return setDigits((d) => d.slice(0, -1));
    setDigits((d) => {
      const next = (d === '0' ? '' : d) + k;
      return Number(next) > MAX_GIFT_SATS ? d : next;
    });
  };

  const review = async () => {
    if (!f || !validation.ok) return;
    setPhase('preparing');
    setError(null);
    try {
      const p = await fundraiserService.prepareDonation(f, validation.sats);
      preparedRef.current = p;
      setPrepared(p);
      setPhase('review');
    } catch (err) {
      setError(err instanceof NutDropError ? err.message : 'We couldn’t prepare your donation.');
      setPhase('details');
    }
  };

  const send = async () => {
    if (!f || !prepared) return;
    executedRef.current = true;
    setPhase('sending');
    try {
      const res = await fundraiserService.donate(f, prepared, {
        name: name.trim() || undefined,
        anonymous,
        message: message.trim() || undefined,
      });
      setGift(res.gift);
      if (!anonymous && name.trim()) useDraftStore.getState().set({ senderName: name.trim() });
      void refreshBalance();
      void refreshGifts();
      if (res.delivered) {
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setPhase('done');
      } else {
        setError(res.error ?? 'We couldn’t deliver your donation yet.');
        setPhase('undelivered');
      }
    } catch (err) {
      setError(err instanceof NutDropError || err instanceof ApiError ? err.message : 'Your donation wasn’t sent.');
      setPhase('error');
      void refreshBalance();
    }
  };

  const retry = async () => {
    if (!gift) return;
    setPhase('sending');
    const res = await fundraiserService.deliverDonation(gift);
    if (res.delivered) setPhase('done');
    else {
      setError(res.error ?? 'Still couldn’t deliver it.');
      setPhase('undelivered');
    }
  };

  if (!f) {
    return (
      <Screen scroll={false} contentStyle={styles.centered}>
        {error ? <Notice tone="danger">{error}</Notice> : <ActivityIndicator color={colors.ink} />}
      </Screen>
    );
  }
  const t = giftThemes[f.theme];

  if (phase === 'done') {
    return (
      <View style={styles.fill}>
        <Screen
          background={t.page}
          contentStyle={styles.centered}
          footer={<PrimaryButton label="Back to the fundraiser" onPress={() => router.back()} />}
        >
          <View style={styles.doneIcon}>
            <HandHeart size={30} color={colors.paper} strokeWidth={2} />
          </View>
          <Text style={[type.overline, styles.centerText]}>Thank you</Text>
          <Text style={[styles.bigTitle, styles.centerText]}>
            {satsLabel(prepared?.giftAmount ?? amount)} for {f.title}
          </Text>
          <Text style={[type.body, styles.centerText]}>
            Your donation is locked so only the organizer can collect it.
          </Text>
        </Screen>
        <Confetti colors={t.confetti} />
      </View>
    );
  }

  if (phase === 'amount') {
    const err = digits && !validation.ok ? amountErrorMessage[validation.reason] : null;
    return (
      <SafeAreaView style={styles.fill} edges={['bottom']}>
        <View style={styles.column}>
          <Text style={type.overline}>Donate to</Text>
          <Text style={styles.title} numberOfLines={2}>
            {f.title}
          </Text>
          <View style={styles.display}>
            <Text style={[styles.amount, !digits && styles.placeholder]} numberOfLines={1} adjustsFontSizeToFit>
              {formatSats(amount)}
            </Text>
            <Text style={styles.unit}>sats</Text>
            <Text style={[type.caption, err && styles.errorText]}>
              {err ?? `You have ${formatSats(spendable)} sats`}
            </Text>
          </View>
          <View style={styles.chips}>
            {PRESETS.map((p) => (
              <Pressable
                key={p}
                onPress={() => setDigits(String(p))}
                disabled={p > spendable}
                style={[styles.chip, amount === p && styles.chipOn, p > spendable && styles.chipOff]}
              >
                <Text style={[styles.chipText, amount === p && styles.chipTextOn]}>{formatSats(p)}</Text>
              </Pressable>
            ))}
          </View>
          <Keypad onKey={onKey} />
          <PrimaryButton
            label="Continue"
            iconRight={ArrowRight}
            onPress={() => setPhase('details')}
            disabled={!validation.ok}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'details' || phase === 'preparing') {
    return (
      <Screen
        edges={['bottom']}
        footer={
          <PrimaryButton
            label="Review donation"
            iconRight={ArrowRight}
            onPress={review}
            loading={phase === 'preparing'}
          />
        }
      >
        <Text style={styles.title}>Add a note</Text>
        <Text style={[type.body, styles.lead]}>Optional. It appears on the fundraiser page.</Text>
        {!anonymous ? (
          <View style={styles.field}>
            <Text style={type.overline}>Your name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={colors.muted}
              style={styles.input}
              maxLength={40}
            />
          </View>
        ) : null}
        <Pressable onPress={() => setAnonymous((v) => !v)} style={styles.anonRow} accessibilityRole="switch">
          <View style={styles.flex}>
            <Text style={type.label}>Donate anonymously</Text>
            <Text style={type.caption}>Your name won’t appear on the page.</Text>
          </View>
          <Switch
            value={anonymous}
            onValueChange={setAnonymous}
            trackColor={{ true: colors.ink, false: colors.line }}
            thumbColor={colors.surface}
            ios_backgroundColor={colors.line}
          />
        </Pressable>
        <View style={styles.field}>
          <Text style={type.overline}>Message</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Good luck with this!"
            placeholderTextColor={colors.muted}
            style={[styles.input, styles.multiline]}
            multiline
            maxLength={200}
          />
        </View>
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </Screen>
    );
  }

  // review / sending / undelivered / error
  return (
    <Screen
      edges={['bottom']}
      footer={
        phase === 'review' ? (
          <PrimaryButton
            label={`Donate ${satsLabel(prepared?.giftAmount ?? amount)}`}
            icon={HandHeart}
            onPress={send}
          />
        ) : phase === 'undelivered' ? (
          <PrimaryButton label="Try delivering again" icon={RefreshCw} onPress={retry} />
        ) : phase === 'error' ? (
          <PrimaryButton label="Back" variant="secondary" onPress={() => setPhase('details')} />
        ) : (
          <PrimaryButton label="Sending…" onPress={() => {}} loading />
        )
      }
    >
      <View style={styles.miniCard}>
        <FundraiserCard theme={f.theme} title={f.title} raised={f.raised} goal={f.goal} />
      </View>
      {prepared ? (
        <View style={styles.receipt}>
          <Row label="Donation" value={satsLabel(prepared.giftAmount)} />
          <Row label="Fees (you cover them)" value={satsLabel(prepared.sendFee + prepared.recipientFee)} />
          <View style={styles.rule} />
          <View style={styles.totalRow}>
            <Text style={type.label}>Total</Text>
            <Text style={styles.total}>{satsLabel(prepared.totalDeducted)}</Text>
          </View>
          <Text style={type.caption}>
            From {anonymous || !name.trim() ? 'Anonymous' : name.trim()}
            {message.trim() ? ` · “${message.trim()}”` : ''}
          </Text>
        </View>
      ) : null}
      {phase === 'review' ? (
        <Notice tone="info" title="Locked to the organizer">
          Only the organizer’s wallet can collect this donation, so nobody else can intercept it. Once sent, it can’t be
          taken back.
        </Notice>
      ) : null}
      {phase === 'undelivered' && error ? (
        <Notice tone="warning" title="Sent, but not delivered yet">
          {`${error} Your donation is saved on this phone and only the organizer can ever collect it.`}
        </Notice>
      ) : null}
      {phase === 'error' && error ? <Notice tone="danger">{error}</Notice> : null}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={[type.body, styles.rowLabel]}>{label}</Text>
      <Text style={type.bodyStrong}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  centered: { justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  column: {
    flex: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  title: { ...type.title, marginTop: space.xs },
  bigTitle: { ...type.title, marginVertical: space.sm },
  lead: { marginTop: space.xs, marginBottom: space.lg },
  display: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 120 },
  amount: { fontFamily: fonts.serif, fontSize: 72, lineHeight: 80, letterSpacing: -2, color: colors.ink },
  placeholder: { color: colors.lineStrong },
  unit: { fontFamily: fonts.sansSemibold, fontSize: 16, color: colors.ink2, marginBottom: space.sm },
  errorText: { color: colors.danger },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginBottom: space.md },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipOff: { opacity: 0.35 },
  chipText: { fontFamily: fonts.sansSemibold, fontSize: 13.5, color: colors.ink },
  chipTextOn: { color: colors.paper },
  field: { gap: space.sm, marginBottom: space.md },
  input: {
    fontFamily: fonts.sansRegular,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: space.md,
    paddingVertical: 14,
  },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  anonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    marginBottom: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  miniCard: { marginBottom: space.lg },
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
  rowLabel: { color: colors.ink2 },
  rule: { height: 1, backgroundColor: colors.ink, opacity: 0.85 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  total: { fontFamily: fonts.serif, fontSize: 32, color: colors.ink },
  doneIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.positive,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: space.lg,
  },
});

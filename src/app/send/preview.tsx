import { router } from 'expo-router';
import { ArrowRight, PenLine } from 'lucide-react-native';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { GiftCard, GiftNote } from '../../components/GiftCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Screen } from '../../components/Screen';
import { StepHeader } from '../../components/StepHeader';
import { effectiveSender, useDraftStore } from '../../state/draft-store';
import { space, type } from '../../theme';

/** Exactly what the recipient sees after the envelope opens. */
export default function Preview() {
  const draft = useDraftStore();
  const { theme, amount, recipientName, message } = draft;
  const senderName = effectiveSender(draft);
  return (
    <Screen
      edges={['bottom']}
      footer={
        <>
          <PrimaryButton label="Looks good" iconRight={ArrowRight} onPress={() => router.push('/send/confirm')} />
          <PrimaryButton label="Edit message" icon={PenLine} variant="ghost" onPress={() => router.back()} />
        </>
      }
    >
      <StepHeader step={5} title="Their gift" />
      <Text style={[type.body, styles.lead]}>This is exactly what they’ll see when they open it.</Text>
      <Animated.View entering={FadeInDown.duration(350)}>
        <GiftCard
          theme={theme}
          amount={amount}
          senderName={senderName}
          recipientName={recipientName.trim() || undefined}
        />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(120).duration(350)}>
        <GiftNote
          message={message.trim() || undefined}
          senderName={senderName}
          style={styles.note}
        />
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: { marginTop: -space.sm, marginBottom: space.lg },
  note: { marginTop: space.md },
});

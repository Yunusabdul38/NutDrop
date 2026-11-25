import { StyleSheet, Text, View } from 'react-native';
import type { Gift, GiftStatus } from '../types/gift';
import { colors, fonts } from '../theme';

type Look = { label: string; dot: string };

const sentCopy: Record<GiftStatus, Look> = {
  draft: { label: 'Draft', dot: colors.muted },
  preparing: { label: 'Preparing', dot: colors.warn },
  ready: { label: 'Ready to share', dot: colors.ink2 },
  shared: { label: 'Waiting to be opened', dot: colors.warn },
  claiming: { label: 'Being claimed', dot: colors.warn },
  claimed: { label: 'Opened', dot: colors.positive },
  reclaimed: { label: 'Taken back', dot: colors.muted },
  failed: { label: 'Not sent', dot: colors.danger },
  unknown: { label: 'Status unavailable', dot: colors.muted },
};

const receivedCopy: Partial<Record<GiftStatus, Look>> = {
  claimed: { label: 'Received', dot: colors.positive },
  claiming: { label: 'Receiving', dot: colors.warn },
  failed: { label: 'Not received', dot: colors.danger },
  unknown: { label: 'Not confirmed yet', dot: colors.warn },
};

/** Quiet status: a coloured dot and a label, no pill soup. */
export function GiftStatusBadge({ gift }: { gift: Pick<Gift, 'status' | 'direction'> }) {
  const c = (gift.direction === 'received' && receivedCopy[gift.status]) || sentCopy[gift.status];
  return (
    <View style={styles.row} accessibilityLabel={`Status: ${c.label}`}>
      <View style={[styles.dot, { backgroundColor: c.dot }]} />
      <Text style={styles.text}>{c.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  text: { fontFamily: fonts.sans, fontSize: 13, color: colors.ink2 },
});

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

const giveawayCopy: Partial<Record<GiftStatus, Look>> = {
  ready: { label: 'Not claimed yet', dot: colors.warn },
  shared: { label: 'Not claimed yet', dot: colors.warn },
  claimed: { label: 'Claimed · used up', dot: colors.positive },
};

const donationCopy: Partial<Record<GiftStatus, Look>> = {
  ready: { label: 'Not delivered yet', dot: colors.warn },
  shared: { label: 'Donated', dot: colors.positive },
  claimed: { label: 'Collected by organizer', dot: colors.positive },
};

type BadgeGift = Pick<Gift, 'status' | 'direction'> & Partial<Pick<Gift, 'delivery'>>;

function lookFor(gift: BadgeGift): Look {
  if (gift.direction === 'received') return receivedCopy[gift.status] ?? sentCopy[gift.status];
  if (gift.delivery === 'giveaway') {
    return giveawayCopy[gift.status] ?? sentCopy[gift.status];
  }
  if (gift.delivery === 'fundraiser') return donationCopy[gift.status] ?? sentCopy[gift.status];
  return sentCopy[gift.status];
}

/** Quiet status: a coloured dot and a label, no pill soup. */
export function GiftStatusBadge({ gift }: { gift: BadgeGift }) {
  const c = lookFor(gift);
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

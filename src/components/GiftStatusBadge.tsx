import { StyleSheet, Text, View } from 'react-native';
import type { Gift, GiftStatus } from '../types/gift';
import { colors, font, radius, space } from '../theme';

const sentCopy: Record<GiftStatus, { label: string; fg: string; bg: string }> = {
  draft: { label: 'Draft', fg: colors.inkSoft, bg: colors.creamDeep },
  preparing: { label: 'Preparing', fg: colors.warning, bg: colors.warningBg },
  ready: { label: 'Ready to share', fg: colors.ink, bg: colors.creamDeep },
  shared: { label: 'Waiting to be opened', fg: colors.warning, bg: colors.warningBg },
  claiming: { label: 'Being claimed', fg: colors.warning, bg: colors.warningBg },
  claimed: { label: 'Claimed', fg: colors.success, bg: colors.successBg },
  reclaimed: { label: 'Taken back', fg: colors.inkSoft, bg: colors.creamDeep },
  failed: { label: 'Not sent', fg: colors.danger, bg: colors.dangerBg },
  unknown: { label: 'Status unavailable', fg: colors.inkSoft, bg: colors.creamDeep },
};

const receivedCopy: Partial<Record<GiftStatus, { label: string; fg: string; bg: string }>> = {
  claimed: { label: 'Received', fg: colors.success, bg: colors.successBg },
  claiming: { label: 'Receiving…', fg: colors.warning, bg: colors.warningBg },
  failed: { label: 'Not received', fg: colors.danger, bg: colors.dangerBg },
};

export function GiftStatusBadge({ gift }: { gift: Pick<Gift, 'status' | 'direction'> }) {
  const c = (gift.direction === 'received' && receivedCopy[gift.status]) || sentCopy[gift.status];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]} accessibilityLabel={`Status: ${c.label}`}>
      <Text style={[styles.text, { color: c.fg }]}>{c.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', paddingHorizontal: space.sm + 2, paddingVertical: 4, borderRadius: radius.pill },
  text: { ...font.small, fontWeight: '700' },
});

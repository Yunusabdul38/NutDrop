import { StyleSheet, Text, View } from 'react-native';
import type { PublicFundraiser } from '../core/fundraisers/fundraiser-api';
import { colors, fonts, space, type } from '../theme';
import { formatSats } from '../utils/amount';

/** Recent supporters and their messages. */
export function Supporters({ recent }: { recent: PublicFundraiser['recent'] }) {
  if (!recent.length) {
    return <Text style={type.caption}>No donations yet. Be the first.</Text>;
  }
  return (
    <View>
      {recent.map((d, i) => (
        <View key={`${d.at}-${i}`} style={[styles.row, i < recent.length - 1 && styles.divider]}>
          <View style={styles.flex}>
            <Text style={styles.name}>{d.name || 'Anonymous'}</Text>
            {d.message ? <Text style={styles.message}>“{d.message}”</Text> : null}
          </View>
          <Text style={styles.amount}>{formatSats(d.amount)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  name: { fontFamily: fonts.sansSemibold, fontSize: 15, color: colors.ink },
  message: { fontFamily: fonts.serifItalic, fontSize: 16, lineHeight: 21, color: colors.ink2 },
  amount: { fontFamily: fonts.serif, fontSize: 20, color: colors.ink },
});

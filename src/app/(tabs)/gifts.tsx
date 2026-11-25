import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftListItem } from '../../components/GiftListItem';
import { useAppStore } from '../../state/app-store';
import { colors, font, radius, space } from '../../theme';

type Filter = 'all' | 'sent' | 'received';

export default function Gifts() {
  const { gifts, refreshGifts } = useAppStore();
  const [filter, setFilter] = useState<Filter>('all');

  useFocusEffect(
    useCallback(() => {
      void refreshGifts();
    }, [refreshGifts]),
  );

  const visible = useMemo(() => (filter === 'all' ? gifts : gifts.filter((g) => g.direction === filter)), [gifts, filter]);

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <View style={styles.column}>
        <Text style={styles.title}>My Gifts</Text>
        <View style={styles.tabs} accessibilityRole="tablist">
          {(['all', 'sent', 'received'] as Filter[]).map((f) => (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === f }}
              style={[styles.tab, filter === f && styles.tabActive]}
            >
              <Text style={[styles.tabText, filter === f && styles.tabTextActive]}>
                {f === 'all' ? 'All' : f === 'sent' ? 'Sent' : 'Received'}
              </Text>
            </Pressable>
          ))}
        </View>
        <FlatList
          data={visible}
          keyExtractor={(g) => g.id}
          contentContainerStyle={{ gap: space.sm, paddingBottom: space.xl }}
          onRefresh={refreshGifts}
          refreshing={false}
          renderItem={({ item }) => (
            <GiftListItem
              gift={item}
              onPress={item.direction === 'sent' ? () => router.push(`/sent/${item.id}`) : undefined}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={{ fontSize: 40 }}>📭</Text>
              <Text style={styles.emptyText}>No gifts here yet.</Text>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.cream },
  column: { flex: 1, paddingHorizontal: space.lg, width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { ...font.title, color: colors.ink, marginTop: space.md, marginBottom: space.md },
  tabs: { flexDirection: 'row', backgroundColor: colors.creamDeep, borderRadius: radius.pill, padding: 4, marginBottom: space.md },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.pill, alignItems: 'center' },
  tabActive: { backgroundColor: colors.card },
  tabText: { ...font.label, color: colors.inkMuted },
  tabTextActive: { color: colors.ink },
  empty: { alignItems: 'center', padding: space.xl },
  emptyText: { ...font.body, color: colors.inkSoft, marginTop: space.sm },
});

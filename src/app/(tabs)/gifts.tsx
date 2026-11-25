import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftListItem } from '../../components/GiftListItem';
import { useAppStore } from '../../state/app-store';
import { colors, fonts, space, type } from '../../theme';

type Filter = 'all' | 'sent' | 'received';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'sent', label: 'Sent' },
  { key: 'received', label: 'Received' },
];

export default function Gifts() {
  const { gifts, refreshGifts } = useAppStore();
  const [filter, setFilter] = useState<Filter>('all');

  useFocusEffect(
    useCallback(() => {
      void refreshGifts();
      void useAppStore.getState().syncGifts();
    }, [refreshGifts]),
  );

  const visible = useMemo(
    () => (filter === 'all' ? gifts : gifts.filter((g) => g.direction === filter)),
    [gifts, filter],
  );

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <View style={styles.column}>
        <Text style={styles.title}>Gifts</Text>
        <View style={styles.tabs} accessibilityRole="tablist">
          {FILTERS.map(({ key, label }) => {
            const active = filter === key;
            return (
              <Pressable
                key={key}
                onPress={() => setFilter(key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.tab, active && styles.tabActive]}
                hitSlop={6}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <FlatList
          data={visible}
          keyExtractor={(g) => g.id}
          contentContainerStyle={{ paddingBottom: space.xl }}
          onRefresh={refreshGifts}
          refreshing={false}
          renderItem={({ item, index }) => (
            <GiftListItem
              gift={item}
              last={index === visible.length - 1}
              onPress={item.direction === 'sent' ? () => router.push(`/sent/${item.id}`) : undefined}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No gifts here yet</Text>
              <Text style={type.caption}>
                {filter === 'received' ? 'Gifts you open will appear here.' : 'Gifts you send will appear here.'}
              </Text>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.paper },
  column: { flex: 1, paddingHorizontal: space.lg, width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { ...type.title, fontSize: 40, lineHeight: 46, marginTop: space.md, marginBottom: space.md },
  tabs: {
    flexDirection: 'row',
    gap: space.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    marginBottom: space.xs,
  },
  tab: { paddingBottom: 10, marginBottom: -1, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: colors.ink },
  tabText: { fontFamily: fonts.sansSemibold, fontSize: 15, color: colors.muted },
  tabTextActive: { color: colors.ink },
  empty: { paddingVertical: space.xxl, gap: 4 },
  emptyTitle: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
});

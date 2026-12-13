import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { BackHeader } from '@/src/components/navigation/back-header';
import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { levels, notebookApi, type NotebookEntry, type NotebookFilters, type UnderstandingLevel } from '@/src/features/flashcards/notebook-api';
import { levelCountOptions, levelRouteParam, selectedLevelTotal, toggleLevel } from '@/src/features/flashcards/notebook/entry-helpers';
import { nextPage, useDebouncedSearch, useFlashcardAccess, useStudyTimezone } from '@/src/features/flashcards/queries';
import { NotebookEntryRow } from '@/src/features/flashcards/components/notebook-entry-row';
import { NotebookEntrySheet } from '@/src/features/flashcards/components/notebook-entry-sheet';
import { FlashcardSignIn, QueryState } from '@/src/features/flashcards/components/query-state';
import { vocabApi } from '@/src/features/vocab/api';
import { colors } from '@/src/theme';

const sorts = { RECENT: 'Mới lưu', DUE: 'Đến hạn', ALPHABET: 'A–Z', WEAKEST: 'Cần luyện' } as const;

export default function NotebookScreen() {
  const { topicId, setId, title } = useLocalSearchParams<{ topicId?: string; setId?: string; title?: string }>();
  const enabled = useFlashcardAccess();
  const [search, setSearch] = useState('');
  const q = useDebouncedSearch(search);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [level, setLevel] = useState<UnderstandingLevel[]>([]);
  const [sort, setSort] = useState<NotebookFilters['sort']>('RECENT');
  const [due, setDue] = useState(false);
  // Keeps the opened entry itself so the sheet survives a refetch (e.g. after a level change) that drops it from the loaded rows.
  const [opened, setOpened] = useState<NotebookEntry | null>(null);
  const timezone = useStudyTimezone();
  const summary = useQuery({
    queryKey: ['flashcards', 'notebook', 'summary', timezone],
    queryFn: () => notebookApi.summary(timezone),
    enabled,
    staleTime: 60_000,
  });
  // Same count and query as the Ôn ngay banner of the Flashcards tab, so both open the same review.
  const dueCards = useQuery({
    queryKey: ['flashcards', 'due', 'count'],
    queryFn: () => vocabApi.dueCards(undefined, 0, 1),
    enabled,
    staleTime: 30_000,
  });
  const dueTotal = dueCards.data?.total ?? 0;
  const filtersActive = Boolean(q || level.length || due);
  const clearFilters = () => { setSearch(''); setLevel([]); setDue(false); };
  const stats = summary.data ? [
    { label: 'Tuần này', value: summary.data.addedLast7Days },
    { label: 'Tổng từ', value: summary.data.total },
    { label: 'Đã thuộc', value: summary.data.masteredCount },
    { label: 'Đang học', value: summary.data.learningCount },
    { label: 'Đến hạn', value: summary.data.dueNow },
  ] : [];
  const levelOptions = levelCountOptions(summary.data?.byLevel);
  const studyLevels = levelRouteParam(level);
  const studyTotal = selectedLevelTotal(summary.data?.byLevel, level);
  const filters = { q, level: level.length ? level : undefined, sort, due: due || undefined, topicId, setId };
  const entries = useInfiniteQuery({
    queryKey: ['flashcards', 'notebook', 'entries', filters],
    queryFn: ({ pageParam, signal }) => notebookApi.entries(filters, pageParam, signal),
    initialPageParam: 0, getNextPageParam: nextPage, enabled, staleTime: 30_000,
  });
  const rows = useMemo(() => entries.data?.pages.flatMap((page) => page.items) ?? [], [entries.data]);
  // Prefer the freshly loaded copy when the row is still listed; otherwise keep the copy taken at open time.
  const openEntry = useMemo(
    () => (opened ? rows.find((row) => row.flashcardId === opened.flashcardId) ?? opened : null),
    [rows, opened],
  );

  return <View className="flex-1 bg-canvas">
    <BackHeader title={title || 'Sổ từ của tôi'} fallbackHref="/(tabs)/flashcards" />
    {!enabled ? <FlashcardSignIn /> : <FlatList
      data={rows}
      keyExtractor={(entry) => entry.flashcardId}
      contentContainerClassName="px-5 pb-10"
      keyboardShouldPersistTaps="handled"
      refreshing={entries.isRefetching && !entries.isFetchingNextPage}
      onRefresh={() => void entries.refetch()}
      ListHeaderComponent={<View className="gap-3 pb-4">
        <Button label={dueTotal > 0 ? `Ôn thẻ đến hạn (${dueTotal})` : 'Chưa có thẻ đến hạn'} disabled={dueTotal === 0} onPress={() => router.push('/flashcards/study')} />
        {stats.length ? <View className="flex-row gap-2" accessibilityRole="summary">{stats.map((item) => <View key={item.label} accessible accessibilityLabel={`${item.label}: ${item.value}`} className="min-h-14 flex-1 items-center justify-center rounded-xl bg-surface px-1 py-2"><Text weight="black" className="text-base">{item.value}</Text><Text className="text-center text-[11px] text-muted" numberOfLines={1}>{item.label}</Text></View>)}</View> : null}
        <TextInput value={search} onChangeText={setSearch} maxLength={100} placeholder="Tìm trong từ đã lưu" placeholderTextColor={colors.muted} accessibilityLabel="Tìm trong sổ từ" className="min-h-12 rounded-2xl border border-line bg-surface px-4 text-ink" />
        <View className="flex-row gap-3"><Button className="flex-1" label="Thêm từ" onPress={() => router.push('/flashcards/notebook-add')} /><Button className="flex-1" variant="secondary" label={filtersOpen ? 'Đóng bộ lọc' : 'Lọc & sắp xếp'} onPress={() => setFiltersOpen(!filtersOpen)} /></View>
        {filtersOpen ? <View className="gap-3 rounded-2xl bg-surface p-4">
          <Text weight="bold">Mức độ ghi nhớ</Text>
          <View className="flex-row flex-wrap gap-2">
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: level.length === 0 }} onPress={() => setLevel([])} className="min-h-11 justify-center rounded-xl px-3" style={{ backgroundColor: level.length === 0 ? colors.accentSoft : colors.canvas }}><Text className="text-sm">{summary.data ? `Tất cả (${summary.data.total})` : 'Tất cả'}</Text></Pressable>
            {levelOptions.map(({ value, count }) => { const selected = level.includes(value); return <Pressable key={value} accessibilityRole="checkbox" accessibilityLabel={`${levels[value]}, ${count} từ`} accessibilityState={{ checked: selected }} onPress={() => setLevel((current) => toggleLevel(current, value))} className="min-h-11 justify-center rounded-xl px-3" style={{ backgroundColor: selected ? colors.accentSoft : colors.canvas }}><Text weight={selected ? 'bold' : 'regular'} className="text-sm">{`${levels[value]} (${count})`}</Text></Pressable>; })}
          </View>
          {studyLevels && studyTotal > 0 ? <Button variant="secondary" label={`Ôn theo mức độ (${studyTotal})`} onPress={() => router.push({ pathname: '/flashcards/study', params: { level: studyLevels } })} /> : null}
          <View className="flex-row flex-wrap gap-2">{(Object.keys(sorts) as (keyof typeof sorts)[]).map((value) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: sort === value }} onPress={() => setSort(value)} className="min-h-11 justify-center rounded-xl px-3" style={{ backgroundColor: sort === value ? colors.accentSoft : colors.canvas }}><Text className="text-sm">{sorts[value]}</Text></Pressable>)}</View>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: due }} onPress={() => setDue(!due)} className="min-h-11 justify-center"><Text>{due ? '✓ ' : ''}Chỉ từ đến hạn ôn</Text></Pressable>
        </View> : null}
        <Text className="text-sm text-muted">{entries.data ? `${entries.data.pages[0].total} từ đã lưu` : 'Sổ từ theo tài khoản của bạn'}</Text>
        <QueryState pending={entries.isPending} error={entries.error} retry={() => void entries.refetch()} />
      </View>}
      renderItem={({ item }) => (
        <NotebookEntryRow entry={item} onOpen={setOpened} />
      )}
      ListEmptyComponent={entries.isSuccess ? (filtersActive
        ? <View className="items-center gap-3 py-8"><Text weight="bold">Không tìm thấy từ nào</Text><Button variant="secondary" label="Xoá bộ lọc" onPress={clearFilters} /></View>
        : <View className="items-center gap-3 py-8"><Text weight="bold">Sổ từ đang trống</Text><Button label="Tra từ điển" onPress={() => router.navigate({ pathname: '/(tabs)/flashcards', params: { dictionary: String(Date.now()) } })} /></View>) : undefined}
      ListFooterComponent={entries.hasNextPage ? <Button label="Tải thêm từ" variant="secondary" loading={entries.isFetchingNextPage} onPress={() => void entries.fetchNextPage()} /> : undefined}
    />}
    <NotebookEntrySheet entry={openEntry} onClose={() => setOpened(null)} />
  </View>;
}

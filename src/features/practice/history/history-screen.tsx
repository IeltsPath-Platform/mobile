import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Ban, CheckCircle2, ChevronRight, ExternalLink, History, Hourglass, TriangleAlert } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/src/components/ui/button';
import { EmptyState } from '@/src/components/ui/empty-state';
import { Skeleton } from '@/src/components/ui/skeleton';
import { StaleNotice } from '@/src/components/ui/stale-notice';
import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';
import { safeErrorMessage } from '@/src/lib/error-message';

import { listExaminerReviews } from '../api/examiner-reviews';
import { getMyGradingJobs } from '../api/grading-jobs';
import { WEB_APP_URL, openOnWeb } from '../api/learning-links';
import { countReviews, dateText, joinReviews, reviewKindText, reviewRoute, reviewSizeText, viewReviews, type ReviewFilter, type ReviewRow } from '../model/examiner-reviews-view';
import { loadBankHistory, loadCourseHistory, loadFreeHistory, loadKnowledgeHistory, type HistoryPage } from '../model/history-loaders';
import { routeOf, type HistoryRow } from '../model/history-view';
import { SKILL_META, skillInk } from '../model/skill-meta';
import { BandIcon, SkillBand } from '../components/skill-band';
import { AiReportList } from '@/src/features/ai-report/report-list';

export type HistoryTab = 'practice' | 'course' | 'knowledge' | 'teacher' | 'reports';
type Skill = 'listening' | 'reading' | 'writing' | 'speaking';

const TABS: { key: HistoryTab; label: string }[] = [
  { key: 'practice', label: 'Luyện 4 kỹ năng' },
  { key: 'teacher', label: 'Giáo viên chấm' },
  { key: 'course', label: 'Trong khóa học' },
  { key: 'knowledge', label: 'Theo kiến thức' },
  { key: 'reports', label: 'Báo cáo AI' },
];
const SKILLS: { key: Skill; label: string }[] = [
  { key: 'listening', label: 'Listening' }, { key: 'reading', label: 'Reading' }, { key: 'writing', label: 'Writing' }, { key: 'speaking', label: 'Speaking' },
];
// A function, not a table: `colors` follows the theme and must be read at render.
const toneColor = (tone: HistoryRow['tone']) => (tone === 'done' ? colors.success : tone === 'late' ? colors.danger : colors.accentWarm);

/** Every submission in one place: the four skills of the practice bank, teacher reviews, course work and knowledge practice. */
export function HistoryScreen({ initialTab = 'practice', initialSkill = 'listening' }: { initialTab?: HistoryTab; initialSkill?: Skill }) {
  const [tab, setTab] = useState<HistoryTab>(initialTab);
  const [skill, setSkill] = useState<Skill>(initialSkill);
  const tabsRef = useRef<ScrollViewInstance>(null);
  return (
    <View className="flex-1 bg-canvas">
      <SkillBand color={colors.heroStart} title="Lịch sử làm bài" subtitle="Bài đã nộp, điểm và trạng thái chấm" right={<BandIcon><History size={22} color={colors.heroStart} /></BandIcon>}>
        <ScrollView ref={tabsRef} horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {TABS.map((item) => {
            const active = tab === item.key;
            return (
              <Pressable
                key={item.key}
                // A tab opened from a link can sit past the right edge: bring the selected one into view once laid out.
                onLayout={item.key === initialTab ? (event) => tabsRef.current?.scrollTo({ x: Math.max(0, event.nativeEvent.layout.x - 16), animated: false }) : undefined}
                onPress={() => setTab(item.key)} accessibilityRole="tab" accessibilityState={{ selected: active }} className="min-h-11 justify-center rounded-full px-4" style={{ backgroundColor: active ? '#ffffff' : 'rgba(255,255,255,0.18)' }}>
                <Text weight="extrabold" className="text-sm" style={{ color: active ? colors.heroStart : '#ffffff' }}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </SkillBand>
      {tab === 'practice' ? (
        <View className="flex-1">
          <View className="flex-row gap-2 px-4 pt-4">
            {SKILLS.map((item) => {
              const active = skill === item.key;
              const Icon = SKILL_META[item.key].Icon;
              return (
                <Pressable key={item.key} onPress={() => setSkill(item.key)} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected: active }} className="min-h-[52px] flex-1 items-center justify-center gap-0.5 rounded-2xl" style={{ backgroundColor: active ? colors.skill[item.key] : colors.surface, borderWidth: 1.5, borderColor: active ? colors.skill[item.key] : colors.line }}>
                  <Icon size={16} color={active ? '#ffffff' : skillInk(item.key)} />
                  <Text weight="bold" className="text-[11px]" style={{ color: active ? '#ffffff' : colors.muted }}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <RowList key={skill} queryKey={['practice', 'history', skill]} load={(page) => (skill === 'writing' || skill === 'speaking' ? loadFreeHistory(skill === 'writing' ? 'WRITING' : 'SPEAKING', page) : loadBankHistory(skill === 'reading' ? 'READING' : 'LISTENING', page))} empty={`Bạn chưa nộp bài ${SKILLS.find((item) => item.key === skill)?.label} nào`} catalog={`/practice/catalog/${skill}`} />
        </View>
      ) : tab === 'course' ? (
        <RowList queryKey={['practice', 'history', 'course']} load={loadCourseHistory} empty="Chưa có bài nộp nào trong khóa học" />
      ) : tab === 'knowledge' ? (
        <RowList queryKey={['practice', 'history', 'knowledge']} load={loadKnowledgeHistory} empty="Chưa có lần luyện theo kiến thức nào" />
      ) : tab === 'reports' ? <AiReportList /> : <TeacherReviews />}
    </View>
  );
}

function RowList({ queryKey, load, empty, catalog }: { queryKey: unknown[]; load: (page: number) => Promise<HistoryPage>; empty: string; catalog?: string }) {
  const insets = useSafeAreaInsets();
  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => load(pageParam),
    getNextPageParam: (last, pages) => (last.hasNext ? pages.length : undefined),
  });
  const rows = query.data?.pages.flatMap((page) => page.rows) ?? [];
  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      renderItem={({ item }) => <HistoryRowCard row={item} />}
      contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 32 }}
      onEndReachedThreshold={0.4}
      onEndReached={() => { if (query.hasNextPage && !query.isFetching) void query.fetchNextPage(); }}
      refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={() => void query.refetch()} tintColor={colors.accent} />}
      ListHeaderComponent={rows.length && query.isRefetchError ? <StaleNotice retrying={query.isRefetching} onRetry={() => void query.refetch()} /> : undefined}
      ListEmptyComponent={query.isPending ? <RowSkeletons /> : query.isError ? (
        <EmptyState title="Chưa tải được lịch sử" message={safeErrorMessage(query.error, 'Chưa tải được lịch sử. Vui lòng thử lại.')} mood="oops" action={<Button label="Thử lại" variant="secondary" onPress={() => void query.refetch()} />} />
      ) : <EmptyState title={empty} message="Bài bạn nộp sẽ hiện ở đây." action={catalog ? <Button label="Chọn đề" onPress={() => router.push(catalog as never)} /> : undefined} />}
      ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator className="py-4" color={colors.accent} /> : query.isFetchNextPageError ? <RetryNextPage onPress={() => void query.fetchNextPage()} /> : undefined}
    />
  );
}

function HistoryRowCard({ row }: { row: HistoryRow }) {
  const route = row.href ? routeOf(row.href) : null;
  const web = row.href && !route && WEB_APP_URL ? row.href : null;
  const color = toneColor(row.tone);
  const open = () => {
    if (route) router.push(route as never);
    else if (web) void openOnWeb(web).catch(() => Alert.alert('Chưa mở được trang', 'Hãy thử lại sau.'));
  };
  return (
    <Pressable disabled={!route && !web} onPress={open} accessibilityRole="button" accessibilityLabel={`${row.meta}. ${row.title}. ${row.status}`} className="flex-row items-center gap-3 rounded-3xl bg-surface p-3" style={{ borderWidth: 1.5, borderBottomWidth: 3.5, borderColor: colors.line, borderBottomColor: colors.edge }}>
      <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: `${color}1f` }}>
        {row.mark ? <><Text className="text-[10px] text-muted">{row.mark.label}</Text><Text weight="black" className="text-base" style={{ color: color }}>{row.mark.value}</Text></>
          : row.tone === 'done' ? <CheckCircle2 size={22} color={color} /> : row.tone === 'late' ? <TriangleAlert size={22} color={color} /> : <Hourglass size={22} color={color} />}
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className="text-xs text-muted">{row.meta}</Text>
        <Text weight="bold" numberOfLines={2} className="text-sm text-ink">{row.title}</Text>
        <Text numberOfLines={1} className="text-xs text-muted">{row.facts.join(' · ')}</Text>
        <Text weight="bold" className="mt-0.5 text-xs" style={{ color: color }}>{row.status}</Text>
      </View>
      {route ? <ChevronRight size={18} color={colors.muted} /> : web ? <ExternalLink size={16} color={colors.muted} /> : null}
    </Pressable>
  );
}

const FILTERS: { key: ReviewFilter; label: string }[] = [{ key: 'ALL', label: 'Tất cả' }, { key: 'DONE', label: 'Đã chấm' }, { key: 'WAITING', label: 'Đang chờ' }];

/** Essays sent to a teacher, joined with how each grading job stands (waiting, late, done, cancelled). */
function TeacherReviews() {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<ReviewFilter>('ALL');
  const reviews = useInfiniteQuery({
    queryKey: ['practice', 'examiner-reviews'],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => listExaminerReviews(pageParam, undefined, signal),
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
    // An examiner can finish at any moment: read the list again whenever the tab opens, not after the app-wide minute.
    staleTime: 0,
  });
  const jobs = useQuery({ queryKey: ['practice', 'grading-jobs'], queryFn: ({ signal }) => getMyGradingJobs(signal), staleTime: 0 });
  const rows = useMemo(() => joinReviews(reviews.data?.pages.flatMap((page) => page.items) ?? [], jobs.data ?? []), [reviews.data, jobs.data]);
  const counts = countReviews(rows);
  const shown = viewReviews(rows, filter);
  const refresh = () => { void reviews.refetch(); void jobs.refetch(); };
  const stale = reviews.isRefetchError || jobs.isRefetchError;
  return (
    <FlatList
      data={shown}
      keyExtractor={(row) => row.reviewSubmissionId}
      renderItem={({ item }) => <ReviewCard row={item} />}
      contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 32 }}
      onEndReachedThreshold={0.4}
      onEndReached={() => { if (reviews.hasNextPage && !reviews.isFetching) void reviews.fetchNextPage(); }}
      refreshControl={<RefreshControl refreshing={reviews.isRefetching} onRefresh={refresh} tintColor={colors.accent} />}
      ListHeaderComponent={rows.length ? (
        <View className="mb-1 gap-2">
          {stale ? <StaleNotice retrying={reviews.isRefetching || jobs.isRefetching} onRetry={refresh} /> : null}
          <View className="flex-row gap-2">
            {FILTERS.map((item) => (
              <Pressable key={item.key} onPress={() => setFilter(item.key)} accessibilityRole="tab" accessibilityState={{ selected: filter === item.key }} className="min-h-11 flex-row items-center gap-1 rounded-full px-3" style={{ backgroundColor: filter === item.key ? colors.accentSoft : colors.surface, borderWidth: 2, borderColor: filter === item.key ? colors.accent : colors.line }}>
                <Text weight="bold" className="text-xs" style={{ color: filter === item.key ? colors.accentDeep : colors.ink }}>{item.label}</Text>
                <Text className="text-xs text-muted">{counts[item.key]}</Text>
              </Pressable>
            ))}
          </View>
          {jobs.isLoadingError ? <Text className="text-xs text-muted">Chưa lấy được trạng thái chấm bài; các bài đang hiện là đang chờ.</Text> : null}
        </View>
      ) : undefined}
      ListEmptyComponent={reviews.isPending ? <RowSkeletons /> : reviews.isError ? (
        <EmptyState title="Chưa tải được danh sách" message={safeErrorMessage(reviews.error, 'Chưa tải được danh sách. Vui lòng thử lại.')} mood="oops" action={<Button label="Thử lại" variant="secondary" onPress={() => void reviews.refetch()} />} />
      ) : rows.length ? <Text className="py-6 text-center text-sm text-muted">Không có bài nào ở mục này.</Text> : (
        <EmptyState title="Bạn chưa gửi bài nào cho giáo viên" message="Khi bạn chọn giáo viên chấm một bài Writing hoặc Speaking, bài đó sẽ hiện ở đây." action={<Button label="Đến danh mục Writing" onPress={() => router.push('/practice/catalog/writing' as never)} />} />
      )}
      ListFooterComponent={reviews.isFetchingNextPage ? <ActivityIndicator className="py-4" color={colors.accent} /> : reviews.isFetchNextPageError ? <RetryNextPage onPress={() => void reviews.fetchNextPage()} /> : undefined}
    />
  );
}

function ReviewCard({ row }: { row: ReviewRow }) {
  const kind = row.done ? 'done' : row.cancelled ? 'cancelled' : row.job?.state === 'OVERDUE' ? 'late' : 'wait';
  const color = kind === 'done' ? colors.success : kind === 'late' ? colors.danger : kind === 'cancelled' ? colors.muted : colors.accentWarm;
  const Icon = kind === 'done' ? CheckCircle2 : kind === 'cancelled' ? Ban : kind === 'late' ? TriangleAlert : Hourglass;
  const status = kind === 'done' ? 'Đã chấm' : kind === 'cancelled' ? 'Đã hủy yêu cầu' : kind === 'late' ? 'Quá hạn 48 giờ' : 'Đang chờ chấm';
  return (
    <Pressable onPress={() => router.push(reviewRoute(row) as never)} accessibilityRole="button" className="flex-row items-center gap-3 rounded-3xl bg-surface p-3" style={{ borderWidth: 1.5, borderBottomWidth: 3.5, borderColor: colors.line, borderBottomColor: colors.edge }}>
      <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: `${color}1f` }}>
        {kind === 'done' && row.band !== null ? <><Text className="text-[10px] text-muted">Band</Text><Text weight="black" className="text-base" style={{ color }}>{row.band.toFixed(1)}</Text></> : <Icon size={22} color={color} />}
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className="text-xs text-muted">{reviewKindText(row)}</Text>
        <Text weight="bold" numberOfLines={2} className="text-sm text-ink">{row.promptPreview || (row.skill === 'SPEAKING' ? 'Bài nói của bạn' : 'Bài viết của bạn')}</Text>
        <Text numberOfLines={1} className="text-xs text-muted">Gửi {dateText(row.requestedAt)}{reviewSizeText(row)}{row.done && row.completedAt ? ` · Chấm ${dateText(row.completedAt)}` : ''}</Text>
        <Text weight="bold" className="mt-0.5 text-xs" style={{ color }}>{status}</Text>
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}

/** Takes the place of the loading spinner when the next page failed. */
function RetryNextPage({ onPress }: { onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button" className="min-h-12 items-center justify-center"><Text weight="bold" className="text-sm text-accent-deep">Chưa tải thêm được. Thử lại</Text></Pressable>;
}

/** Placeholder rows shaped like the history cards while the first page loads. */
function RowSkeletons() {
  return <View className="gap-2.5">{[0, 1, 2, 3].map((index) => <Skeleton key={index} height={84} radius={24} />)}</View>;
}

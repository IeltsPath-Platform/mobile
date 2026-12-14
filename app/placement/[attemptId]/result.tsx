import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { CalendarDays, Layers, X } from 'lucide-react-native';
import { useCallback, useEffect } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { LightStatusBar, StatusBarStrip } from '@/src/components/ui/band-status-bar';
import { Button } from '@/src/components/ui/button';
import { OwlMascot } from '@/src/components/ui/owl-mascot';
import { Text } from '@/src/components/ui/text';
import { PLACEMENT_NOT_FOUND, placementApi, type CourseSummary, type LearningGoal, type PlacementResult } from '@/src/features/placement/api';
import { formatTakenAt, placementVerdict, poolLabel } from '@/src/features/placement/report';
import { CourseRow, GoalRow, Highlights, SkillBoard, skillBands } from '@/src/features/placement/report-sections';
import { ApiError } from '@/src/lib/api-client';
import { colors } from '@/src/theme';

const POLL_MS = 4000;
/** About three minutes of waiting before the screen says grading is slow. */
const MAX_POLLS = 45;

const goHome = () => router.dismissTo('/(tabs)' as never);

const notFound = (error: unknown) => error instanceof ApiError && error.code === PLACEMENT_NOT_FOUND;
const stillGrading = (error: unknown) => error instanceof ApiError && error.status === 404 && !notFound(error);

/** Waits for the grade (essays and recordings are graded after submit), then shows the report. */
export default function PlacementResultScreen() {
  const { attemptId = '', from } = useLocalSearchParams<{ attemptId: string; from?: string }>();
  // Opened from the history list or a notice, leaving goes back there (home when a push opened the app straight here);
  // after a test it goes home, not to the submitted test.
  const leave = from === 'history' || (from === 'notification' && router.canGoBack()) ? () => router.back() : goHome;
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const result = useQuery({
    queryKey: ['placement', 'result', attemptId],
    queryFn: ({ signal }) => placementApi.result(attemptId, signal),
    // 404 means "still grading": keep asking; any other error, or an attempt that is not this learner's, stops.
    retry: (count, error) => stillGrading(error) && count < MAX_POLLS,
    retryDelay: POLL_MS,
    // A result that still waits for a teacher is replaced by a new version when the teacher finishes: look again every minute.
    refetchInterval: (query) => (query.state.data?.pendingExaminerSkills?.length && query.state.dataUpdateCount < 60 ? 60_000 : false),
  });
  const graded = Boolean(result.data);
  const goal = useQuery({ queryKey: ['placement', 'goal'], queryFn: ({ signal }) => placementApi.goal(signal), enabled: graded, staleTime: 60_000 });
  // The recommended course follows the band Learning stores, read once the result is in.
  const courses = useQuery({ queryKey: ['placement', 'courses', attemptId], queryFn: ({ signal }) => placementApi.courses(signal), enabled: graded, staleTime: 60_000 });

  // The band is stored once grading ends, so the home card and the start screen read it again then.
  useEffect(() => {
    if (graded) void client.invalidateQueries({ queryKey: ['placement', 'options'] });
  }, [graded, client]);

  // The test is over: Back leaves for home rather than returning to the submitted test underneath. Opened from a notice,
  // Back returns to it as usual, and goes home only when a push opened the app straight on this screen.
  useFocusEffect(useCallback(() => {
    if (from === 'history') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (from === 'notification' && router.canGoBack()) return false;
      goHome();
      return true;
    });
    return () => subscription.remove();
  }, [from]));

  const grading = result.isPending || (result.isFetching && !result.data);
  const missing = !grading && notFound(result.error);

  if (result.data) {
    return (
      <View className="flex-1 bg-canvas">
        <ScrollView contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 16 }}>
          <Report result={result.data} goal={goal.data ?? null} courses={courses.data ?? []} topInset={insets.top} onClose={leave} />
        </ScrollView>
        <StatusBarStrip color={colors.heroStart} />
        <LightStatusBar />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="flex-grow justify-center px-6 pb-6" contentContainerStyle={{ paddingTop: insets.top + 24 }}>
        {grading ? (
          <View className="items-center">
            <OwlMascot mood="wave" size={120} />
            <Text weight="black" className="mt-5 text-center text-2xl">Đang chấm bài của bạn</Text>
            <Text className="mt-2 text-center text-[15px] leading-6 text-muted">Bài viết và bài nói được chấm tự động, có thể mất một đến hai phút. Bạn có thể rời màn này, kết quả vẫn được lưu.</Text>
            <ActivityIndicator className="mt-6" color={colors.accent} />
          </View>
        ) : (
          <View className="items-center">
            <OwlMascot mood="oops" size={120} />
            <Text weight="black" className="mt-5 text-center text-2xl">{missing ? 'Không tìm thấy kết quả' : 'Kết quả chưa sẵn sàng'}</Text>
            <Text className="mt-2 text-center text-[15px] leading-6 text-muted">
              {missing
                ? 'Bài kiểm tra này không thuộc tài khoản đang đăng nhập. Hãy đăng nhập đúng tài khoản đã làm bài, hoặc xem lịch sử kiểm tra của bạn.'
                : stillGrading(result.error)
                  ? 'Việc chấm đang lâu hơn bình thường. Bài của bạn đã được nộp, hãy kiểm tra lại sau ít phút.'
                  : result.error?.message}
            </Text>
          </View>
        )}
      </ScrollView>
      <View className="px-5 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
        {!grading && !missing ? <Button label="Kiểm tra lại" onPress={() => void result.refetch()} /> : null}
        <Button className="mt-1" variant="ghost" label={from === 'history' || (from === 'notification' && router.canGoBack()) ? 'Quay lại' : 'Về trang Hôm nay'} onPress={leave} />
      </View>
    </View>
  );
}

/**
 * The report: a hero with the overall band, what stands out (the skill to work on first, the strongest), then the four
 * skills (each opens its details), the goal and the courses.
 */
function Report({ result, goal, courses, topInset, onClose }: { result: PlacementResult; goal: LearningGoal | null; courses: CourseSummary[]; topInset: number; onClose: () => void }) {
  const bands = skillBands(result);
  const overall = result.overallBand;
  const note = result.reachedCeiling && result.ceiling != null
    ? `Bạn chạm mức cao nhất đề này đo được (${result.ceiling.toFixed(1)}). Làm đề mức cao hơn để biết chính xác hơn.`
    : result.pendingExaminerSkills?.length ? 'Một phần bài đang chờ giáo viên chấm. Band sẽ được cập nhật khi giáo viên chấm xong, bạn có thể quay lại xem sau.'
      : result.partial ? 'Kỹ năng chưa chấm xong không bị tính là 0.' : null;
  const pool = poolLabel(result.pool);
  const takenAt = result.completedAt ? formatTakenAt(result.completedAt) : '';

  return (
    <View>
      <View style={{ backgroundColor: colors.heroStart, paddingTop: Math.max(topInset, 12), paddingHorizontal: 20, paddingBottom: 24, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -70, top: -60, width: 230, height: 230, borderRadius: 115, backgroundColor: '#ffffff', opacity: 0.08 }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: -60, bottom: -90, width: 180, height: 180, borderRadius: 90, backgroundColor: '#ffffff', opacity: 0.06 }} />
        <View className="flex-row items-center justify-between">
          <Text weight="bold" className="text-xs uppercase tracking-wider" style={{ color: '#ffffffcc' }}>Kết quả kiểm tra trình độ</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Đóng" className="-mr-2 h-11 w-11 items-center justify-center rounded-full active:opacity-60">
            <X size={22} color="#ffffff" />
          </Pressable>
        </View>
        <View className="mt-1 flex-row items-center gap-4">
          <BandRing band={overall} />
          <View className="flex-1">
            <Text weight="bold" className="text-sm" style={{ color: '#ffffffcc' }}>Band tổng ước tính</Text>
            <Text accessibilityRole="header" weight="black" className="mt-0.5 text-xl leading-7" style={{ color: '#ffffff' }}>{placementVerdict(overall)}</Text>
          </View>
        </View>
        {pool || takenAt ? (
          <View className="mt-4 flex-row flex-wrap gap-2">
            {pool ? <HeroChip icon={<Layers size={13} color="#ffffff" />} text={pool} /> : null}
            {takenAt ? <HeroChip icon={<CalendarDays size={13} color="#ffffff" />} text={takenAt} /> : null}
          </View>
        ) : null}
        {note ? <View className="mt-3 rounded-2xl px-3.5 py-2.5" style={{ backgroundColor: '#ffffff1f' }}><Text className="text-[13px] leading-5" style={{ color: '#ffffff' }}>{note}</Text></View> : null}
      </View>

      <View className="px-4">
        <Highlights bands={bands} />
        <SkillBoard result={result} bands={bands} targetBand={goal?.targetBand ?? null} attemptId={result.attemptId} />
        <GoalRow overall={overall ?? 0} goal={goal} onSetGoal={() => router.push('/placement/goal' as never)} />
        <CourseRow courses={courses} />
      </View>
    </View>
  );
}

const RING = 104;
const STROKE = 9;

/** The overall band in a ring that fills in proportion to band 9. */
function BandRing({ band }: { band: number | null }) {
  const radius = (RING - STROKE) / 2;
  const length = 2 * Math.PI * radius;
  const filled = band == null ? 0 : Math.min(1, Math.max(0, band / 9));
  return (
    <View accessible accessibilityLabel={band == null ? 'Chưa có band tổng' : `Band tổng ${band.toFixed(1)} trên 9`} style={{ width: RING, height: RING }} className="items-center justify-center">
      <Svg width={RING} height={RING} style={{ position: 'absolute' }}>
        <Circle cx={RING / 2} cy={RING / 2} r={radius} stroke="#ffffff33" strokeWidth={STROKE} fill="none" />
        {filled > 0 ? (
          <Circle cx={RING / 2} cy={RING / 2} r={radius} stroke="#ffffff" strokeWidth={STROKE} fill="none" strokeLinecap="round"
            strokeDasharray={`${length * filled} ${length}`} transform={`rotate(-90 ${RING / 2} ${RING / 2})`} />
        ) : null}
      </Svg>
      <Text weight="black" style={{ fontSize: 36, lineHeight: 42, color: '#ffffff', fontVariant: ['tabular-nums'] }}>{band == null ? '–' : band.toFixed(1)}</Text>
      <Text weight="bold" className="-mt-1 text-[11px]" style={{ color: '#ffffffb3' }}>/ 9.0</Text>
    </View>
  );
}

function HeroChip({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5" style={{ backgroundColor: '#ffffff26' }}>
      {icon}
      <Text weight="bold" className="text-xs" style={{ color: '#ffffff' }}>{text}</Text>
    </View>
  );
}

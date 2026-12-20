import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { BackHeader } from '@/src/components/navigation/back-header';
import { Text } from '@/src/components/ui/text';
import { FlashcardSignIn, QueryState } from '@/src/features/flashcards/components/query-state';
import {
  ReviewAchievementsPanel,
  VocabularyMapPanel,
} from '@/src/features/flashcards/components/progress-collapsible-panels';
import { Panel, ProgressBar } from '@/src/features/flashcards/components/progress-ui';
import { WeeklyGoalPanel } from '@/src/features/flashcards/components/weekly-goal-panel';
import { notebookApi } from '@/src/features/flashcards/notebook-api';
import { useFlashcardAccess, useStudyTimezone } from '@/src/features/flashcards/queries';
import { colors } from '@/src/theme';

const NOTEBOOK_KEY = ['flashcards', 'notebook'] as const;

export default function VocabularyProgressScreen() {
  const enabled = useFlashcardAccess();
  const timezone = useStudyTimezone();
  const client = useQueryClient();

  const summary = useQuery({
    queryKey: [...NOTEBOOK_KEY, 'summary', timezone],
    queryFn: () => notebookApi.summary(timezone),
    enabled,
  });
  const recent = useQuery({
    queryKey: [...NOTEBOOK_KEY, 'recent-result'],
    queryFn: notebookApi.recentResult,
    enabled,
  });

  return (
    <View className="flex-1 bg-canvas">
      <BackHeader title="Tiến độ từ vựng" fallbackHref="/(tabs)/flashcards" />
      {!enabled ? (
        <FlashcardSignIn />
      ) : (
        <ScrollView
          contentContainerClassName="px-5 pb-10"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={summary.isRefetching || recent.isRefetching}
              onRefresh={() => {
                void client.invalidateQueries({ queryKey: NOTEBOOK_KEY });
                void client.invalidateQueries({ queryKey: ['vocab', 'achievements'] });
              }}
            />
          }
        >
          <Panel>
            <Text weight="bold" className="text-lg">
              Sổ từ của bạn
            </Text>
            <QueryState pending={summary.isPending} error={summary.error} retry={() => void summary.refetch()} />
            {summary.data ? (
              <>
                <View className="flex-row gap-2">
                  <View className="flex-1 items-center rounded-2xl bg-canvas py-3">
                    <Text weight="black" className="text-2xl text-accent-deep">
                      {summary.data.total}
                    </Text>
                    <Text className="mt-0.5 text-xs text-muted">Từ đã lưu</Text>
                  </View>
                  <View className="flex-1 items-center rounded-2xl py-3" style={{ backgroundColor: colors.successSoft }}>
                    <Text weight="black" className="text-2xl" style={{ color: colors.success }}>
                      {summary.data.masteredCount}
                    </Text>
                    <Text className="mt-0.5 text-xs text-muted">Đã thuộc</Text>
                  </View>
                  <View className="flex-1 items-center rounded-2xl py-3" style={{ backgroundColor: colors.accentSoft }}>
                    <Text weight="black" className="text-2xl text-accent-deep">
                      {summary.data.dueNow}
                    </Text>
                    <Text className="mt-0.5 text-xs text-muted">Cần ôn</Text>
                  </View>
                </View>
                <Text className="text-sm text-muted">
                  Hôm nay: {summary.data.reviewedToday} từ trong sổ đã ôn · 7 ngày qua: +{summary.data.addedLast7Days} từ
                </Text>
              </>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/flashcards/notebook')}
              className="mt-1 min-h-11 justify-center"
            >
              <Text weight="bold" className="text-sm text-accent-deep">
                Xem từ đã lưu →
              </Text>
            </Pressable>
          </Panel>

          <WeeklyGoalPanel timezone={timezone} />

          <Panel>
            <Text weight="bold">Lượt ôn gần nhất</Text>
            <QueryState pending={recent.isPending} error={recent.error} retry={() => void recent.refetch()} />
            {recent.data ? (
              <>
                <View className="flex-row items-center justify-between">
                  <Text weight="semibold">Ôn thẻ từ</Text>
                  <View
                    className="rounded-full px-2.5 py-1"
                    style={{ backgroundColor: recent.data.percent >= 80 ? colors.successSoft : colors.accentSoft }}
                  >
                    <Text
                      weight="bold"
                      className="text-xs"
                      style={{ color: recent.data.percent >= 80 ? colors.success : colors.accentDeep }}
                    >
                      {recent.data.percent}%
                    </Text>
                  </View>
                </View>
                <Text className="text-sm text-muted">
                  {recent.data.correct}/{recent.data.total} đúng ·{' '}
                  {new Date(recent.data.finishedAt).toLocaleString('vi-VN', { timeZone: timezone })}
                </Text>
                <ProgressBar
                  value={recent.data.correct}
                  max={recent.data.total}
                  color={recent.data.percent >= 80 ? colors.success : colors.accent}
                />
              </>
            ) : recent.isSuccess ? (
              <Text className="text-sm text-muted">Chưa có lượt ôn được ghi nhận.</Text>
            ) : null}
          </Panel>

          <VocabularyMapPanel />
          <ReviewAchievementsPanel timezone={timezone} />
        </ScrollView>
      )}
    </View>
  );
}

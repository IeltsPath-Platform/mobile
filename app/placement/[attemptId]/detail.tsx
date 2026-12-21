import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { BackHeader } from '@/src/components/navigation/back-header';
import { Button } from '@/src/components/ui/button';
import { EmptyState } from '@/src/components/ui/empty-state';
import { placementApi } from '@/src/features/placement/api';
import { PlacementSkillDetail } from '@/src/features/placement/skill-detail';
import { colors } from '@/src/theme';

/** The Writing or Speaking detail of a placement report, opened from it (the result is then already in the cache). */
export default function PlacementSkillDetailScreen() {
  const { attemptId = '', skill } = useLocalSearchParams<{ attemptId: string; skill?: string }>();
  const report = `/placement/${attemptId}/result`;
  const result = useQuery({ queryKey: ['placement', 'result', attemptId], queryFn: ({ signal }) => placementApi.result(attemptId, signal) });

  if (result.isPending) return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator color={colors.accent} /></View>;
  if (!result.data) {
    return (
      <View className="flex-1 bg-canvas">
        <BackHeader title="Kết quả kiểm tra" fallbackHref={report} />
        <EmptyState mood="oops" title="Chưa tải được kết quả" message={result.error?.message} action={<Button label="Thử lại" variant="secondary" onPress={() => void result.refetch()} />} />
      </View>
    );
  }
  return <PlacementSkillDetail result={result.data} skill={skill === 'SPEAKING' ? 'SPEAKING' : 'WRITING'} fallbackHref={report} />;
}

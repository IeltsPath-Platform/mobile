import { View } from 'react-native';

import { Skeleton } from '@/src/components/ui/skeleton';

export function WordDetailSkeleton() {
  return (
    <View accessibilityLabel="Đang tải từ vựng" className="gap-4 p-4">
      <Skeleton height={132} radius={16} />
      <Skeleton height={44} radius={12} />
      <Skeleton height={120} radius={16} />
      <Skeleton height={120} radius={16} />
    </View>
  );
}

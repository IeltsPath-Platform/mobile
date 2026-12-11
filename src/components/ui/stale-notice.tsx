import { CloudOff } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { colors } from '@/src/theme';

import { Text } from './text';

type StaleNoticeProps = {
  /** True while the retry is running: the notice stays until fresh data lands. */
  retrying: boolean;
  onRetry: () => void;
};

/** Shown above a list that kept its earlier rows because the latest refresh failed, so old data is not taken for new. */
export function StaleNotice({ retrying, onRetry }: StaleNoticeProps) {
  return (
    <View accessibilityLiveRegion="polite" className="flex-row items-center gap-2 rounded-2xl pl-3.5" style={{ backgroundColor: colors.warmSoft }}>
      <CloudOff size={18} color={colors.accentWarm} />
      <Text className="flex-1 py-3 text-sm text-ink">Chưa cập nhật được. Bạn đang xem danh sách đã tải trước đó.</Text>
      <Pressable disabled={retrying} onPress={onRetry} accessibilityRole="button" accessibilityState={{ disabled: retrying, busy: retrying }} className="min-h-12 justify-center px-3.5">
        <Text weight="bold" className={`text-sm ${retrying ? 'text-muted' : 'text-accent-deep'}`}>{retrying ? 'Đang tải…' : 'Thử lại'}</Text>
      </Pressable>
    </View>
  );
}

import { ActivityIndicator, Pressable } from 'react-native';

import { colors } from '@/src/theme';

import { Text } from './text';

type NextPageFooterProps = {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
};

/**
 * End of a paged list: a spinner while the next page loads, a retry button when it failed.
 * The list must not load more by itself after a failure: swapping the two changes the content height, which fires
 * `onEndReached` again and would repeat the request without end.
 */
export function NextPageFooter({ loading, failed, onRetry }: NextPageFooterProps) {
  if (loading) return <ActivityIndicator className="py-4" color={colors.accent} />;
  if (!failed) return null;
  return (
    <Pressable onPress={onRetry} accessibilityRole="button" className="min-h-12 items-center justify-center">
      <Text weight="bold" className="text-sm text-accent-deep">Chưa tải thêm được. Thử lại</Text>
    </Pressable>
  );
}

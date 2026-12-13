import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { BackHeader } from '@/src/components/navigation/back-header';
import { Button } from '@/src/components/ui/button';
import { FormAlert } from '@/src/components/ui/form-alert';
import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

import { FlashcardSignIn } from '../../components/query-state';

type QuizShellProps = {
  title: string;
  fallbackHref: string;
  enabled: boolean;
  loading: boolean;
  error?: string;
  onRetry: () => void;
  /** Cards the mode needs before it can start. */
  minCards: number;
  cardCount: number | undefined;
  children: ReactNode;
};

/** The sign-in, loading, error and "not enough cards" states shared by Learn and Test mode. */
export function QuizShell({ title, fallbackHref, enabled, loading, error, onRetry, minCards, cardCount, children }: QuizShellProps) {
  if (!enabled)
    return (
      <View className="flex-1 bg-canvas">
        <FlashcardSignIn />
      </View>
    );
  const header = <BackHeader title={title} fallbackHref={fallbackHref} />;
  if (loading)
    return (
      <View className="flex-1 bg-canvas">
        {header}
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.accent} />
          <Text className="mt-3 text-sm text-muted">Đang tải thẻ…</Text>
        </View>
      </View>
    );
  if (error || cardCount === undefined)
    return (
      <View className="flex-1 bg-canvas">
        {header}
        <View className="gap-4 px-5 pt-5">
          <FormAlert tone="error" message={error ?? 'Không tải được bộ thẻ.'} />
          <Button variant="secondary" label="Thử lại" onPress={onRetry} />
        </View>
      </View>
    );
  if (cardCount < minCards)
    return (
      <View className="flex-1 bg-canvas">
        {header}
        <View className="px-5 pt-5">
          <Text className="text-base leading-6 text-muted">{`Cần ít nhất ${minCards} thẻ trong bộ để dùng chế độ này. Hãy thêm thẻ rồi quay lại.`}</Text>
        </View>
      </View>
    );
  return <View className="flex-1 bg-canvas">{children}</View>;
}

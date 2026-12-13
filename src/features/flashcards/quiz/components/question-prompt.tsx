import { Image } from 'expo-image';
import { View } from 'react-native';

import { Card } from '@/src/components/ui/card';
import { Text } from '@/src/components/ui/text';

type QuestionPromptProps = {
  label: string;
  text: string;
  imageUrl?: string | null;
};

/** The question card: a small caption, the prompt text and the card's picture when it has one. */
export function QuestionPrompt({ label, text, imageUrl }: QuestionPromptProps) {
  return (
    <Card className="gap-3">
      <Text weight="bold" className="text-xs uppercase tracking-wide text-muted">
        {label}
      </Text>
      <Text accessibilityRole="header" weight="black" className="text-2xl leading-8 text-ink">
        {text}
      </Text>
      {imageUrl ? (
        <View className="overflow-hidden rounded-2xl">
          <Image source={{ uri: imageUrl }} accessibilityIgnoresInvertColors style={{ width: '100%', height: 160 }} contentFit="cover" />
        </View>
      ) : null}
    </Card>
  );
}

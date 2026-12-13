import { Check, ChevronLeft, ChevronRight, Volume2 } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { FlipCard } from '@/src/features/flashcards/components/flip-card';
import { speakVocabularyPronunciation } from '@/src/features/vocab/pronunciation';
import type { DeckItem } from '@/src/features/vocab/api';
import { colors } from '@/src/theme';

const SWIPE_DISTANCE = 50;

type Props = {
  items: readonly DeckItem[];
  knownIds: ReadonlySet<string>;
  markingId: string | null;
  error: string;
  onMarkKnown: (item: DeckItem) => void;
};

/** Flipping viewer for every card of a deck: swipe or use the arrows, tap the card to flip. */
export function DeckCardViewer({ items, knownIds, markingId, error, onMarkKnown }: Props) {
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const count = items.length;
  // Cards can disappear (removed from the deck): keep the position inside the list.
  const index = Math.max(0, Math.min(position, count - 1));
  const current = items[index];

  const go = useCallback((offset: number) => {
    setFlipped(false);
    setPosition(() => Math.min(Math.max(index + offset, 0), count - 1));
  }, [count, index]);

  const pan = useMemo(
    () => PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 16 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
      onPanResponderRelease: (_event, gesture) => {
        if (gesture.dx <= -SWIPE_DISTANCE) go(1);
        else if (gesture.dx >= SWIPE_DISTANCE) go(-1);
      },
    }),
    [go],
  );

  if (!current) return null;
  const known = knownIds.has(current.flashcardId);
  return (
    <View>
      <View {...pan.panHandlers}>
        <FlipCard
          key={current.flashcardId}
          front={current.front}
          back={current.back}
          imageUrl={current.imageUrl}
          ipa={current.ipa}
          example={current.exampleSentence}
          flipped={flipped}
          onFlip={() => setFlipped((value) => !value)}
        />
      </View>
      <View className="mt-3 flex-row items-center justify-between">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Thẻ trước"
          disabled={index === 0}
          onPress={() => go(-1)}
          className="h-11 w-11 items-center justify-center rounded-full border border-line bg-surface"
          style={{ opacity: index === 0 ? 0.4 : 1 }}
        >
          <ChevronLeft size={22} color={colors.accentDeep} />
        </Pressable>
        <View className="flex-row items-center gap-3">
          <Text accessibilityLabel={`Thẻ ${index + 1} trên ${count}`} weight="bold">
            {index + 1}/{count}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Nghe phát âm ${current.front}`}
            onPress={() => void speakVocabularyPronunciation(current.front)}
            className="h-11 w-11 items-center justify-center rounded-full"
          >
            <Volume2 size={20} color={colors.muted} />
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Thẻ sau"
          disabled={index >= count - 1}
          onPress={() => go(1)}
          className="h-11 w-11 items-center justify-center rounded-full border border-line bg-surface"
          style={{ opacity: index >= count - 1 ? 0.4 : 1 }}
        >
          <ChevronRight size={22} color={colors.accentDeep} />
        </Pressable>
      </View>
      {/* The notebook level endpoint only accepts dictionary cards; manual cards have no understanding level. */}
      {current.sourceType === 'VOCABULARY_SENSE' ? (
        <Button
          className="mt-3"
          variant={known ? 'secondary' : 'success'}
          label={known ? 'Đã thuộc' : 'Đánh dấu đã thuộc'}
          icon={<Check size={18} color={known ? colors.accentDeep : 'white'} />}
          loading={markingId === current.flashcardId}
          disabled={known || markingId !== null}
          onPress={() => onMarkKnown(current)}
        />
      ) : null}
      {error ? <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text> : null}
    </View>
  );
}

import { Image } from 'expo-image';
import { NotebookText, Volume2 } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { levels, type NotebookEntry } from '@/src/features/flashcards/notebook-api';
import { formatRelativeDue, LEVEL_TONE } from '@/src/features/flashcards/notebook/entry-helpers';
import { partOfSpeechLabel } from '@/src/features/vocab/components/word-detail/sections';
import { speakVocabularyPronunciation } from '@/src/features/vocab/pronunciation';
import { colors } from '@/src/theme';

export const NotebookEntryRow = memo(function NotebookEntryRow({
  entry,
  onOpen,
}: {
  entry: NotebookEntry;
  onOpen: (entry: NotebookEntry) => void;
}) {
  const tone = colors[LEVEL_TONE[entry.level]];
  const due = formatRelativeDue(entry.nextReviewAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Xem chi tiết ${entry.lemma}, ${levels[entry.level]}, ${due.text}`}
      onPress={() => onOpen(entry)}
      className="mb-3 rounded-2xl border border-line bg-surface p-4"
    >
      <View className="flex-row items-center gap-3">
        {entry.imageUrl ? (
          <Image
            source={{ uri: entry.imageUrl }}
            accessibilityLabel={entry.lemma}
            contentFit="cover"
            style={{ width: 56, height: 56, borderRadius: 12 }}
          />
        ) : null}
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text weight="bold" className="shrink text-lg" numberOfLines={1}>{entry.lemma}</Text>
            {entry.note ? <NotebookText size={15} color={colors.muted} accessibilityLabel="Có ghi chú" /> : null}
          </View>
          <Text className="text-sm text-muted" numberOfLines={1}>
            {[entry.ipa, partOfSpeechLabel(entry.partOfSpeech), entry.cefrLevel].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Nghe phát âm ${entry.lemma}`}
          onPress={() => void speakVocabularyPronunciation(entry.lemma, entry.pronunciationAudioReference)}
          hitSlop={4}
          className="h-11 w-11 items-center justify-center rounded-full bg-accent-soft"
        >
          <Volume2 size={19} color={colors.accentDeep} />
        </Pressable>
      </View>
      <Text className="mt-2" numberOfLines={2}>{entry.vietnameseMeaning || entry.englishDefinition}</Text>
      {entry.exampleSentence ? (
        <Text className="mt-2 text-sm italic text-muted" numberOfLines={2}>{entry.exampleSentence}</Text>
      ) : null}
      <View className="mt-3 flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-1.5 rounded-full px-2.5 py-1" style={{ backgroundColor: `${tone}26` }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tone }} />
          <Text weight="bold" className="text-xs text-ink">{levels[entry.level]}</Text>
        </View>
        <Text weight={due.isDue ? 'bold' : undefined} className={`text-xs ${due.isDue ? 'text-accent-deep' : 'text-muted'}`}>{due.text}</Text>
      </View>
    </Pressable>
  );
});

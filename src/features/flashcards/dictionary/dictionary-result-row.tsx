import { Bookmark, BookmarkCheck, ChevronRight, Volume2 } from 'lucide-react-native';
import { memo } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { dictionaryRowModel, splitByKeyword, type DictionaryWord } from '@/src/features/flashcards/dictionary/dictionary-model';
import { partOfSpeechLabel } from '@/src/features/vocab/components/word-detail/sections';
import { speakVocabularyPronunciation } from '@/src/features/vocab/pronunciation';
import { colors } from '@/src/theme';

type Props = {
  word: DictionaryWord;
  keyword: string;
  savedIds: readonly string[];
  /** Saved state is unknown until the notebook query answers, so saving stays off meanwhile. */
  savedReady: boolean;
  saving: boolean;
  onOpen: (word: DictionaryWord) => void;
  onSave: (word: DictionaryWord) => void;
};

/** Compact, scannable dictionary result: tap the row for details, the bookmark to save. */
export const DictionaryResultRow = memo(function DictionaryResultRow({ word, keyword, savedIds, savedReady, saving, onOpen, onSave }: Props) {
  const row = dictionaryRowModel(word, savedIds);
  const meta = [partOfSpeechLabel(row.partOfSpeech), row.cefrLevel, row.academic ? 'AWL' : null].filter(Boolean).join(' · ');
  const bookmarkLabel = row.allSaved
    ? `Đã lưu ${word.lemma}, mở chi tiết`
    : row.saveMode === 'multi'
      ? `Chọn nghĩa để lưu ${word.lemma} vào sổ từ`
      : `Lưu ${word.lemma} vào sổ từ`;
  return (
    <View className="mb-2 flex-row items-center rounded-2xl border border-line bg-surface">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Mở chi tiết từ ${word.lemma}`}
        onPress={() => onOpen(word)}
        className="min-h-[76px] flex-1 flex-row items-center gap-2 py-3 pl-4 pr-1 active:opacity-70"
      >
        <View className="min-w-0 flex-1 gap-1">
          <View className="flex-row items-center gap-2">
            <Text numberOfLines={1} className="shrink text-base text-accent-deep">
              {splitByKeyword(word.lemma, keyword).map((part, index) => (
                <Text key={index} weight={part.match ? 'black' : 'bold'} className="text-base text-accent-deep">
                  {part.text}
                </Text>
              ))}
            </Text>
            {word.ipa ? <Text numberOfLines={1} className="shrink-[2] text-xs text-muted">{word.ipa}</Text> : null}
          </View>
          {meta ? <Text numberOfLines={1} weight="semibold" className="text-xs text-muted">{meta}</Text> : null}
          {row.mainMeaning ? (
            <Text numberOfLines={1} className="text-sm text-ink">
              {row.mainMeaning}
              {row.extraSenses > 0 ? <Text className="text-xs text-muted">{`  +${row.extraSenses} nghĩa`}</Text> : null}
            </Text>
          ) : null}
        </View>
        <ChevronRight size={18} color={colors.muted} />
      </Pressable>
      <View className="items-center pr-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Nghe phát âm từ ${word.lemma}`}
          onPress={() => void speakVocabularyPronunciation(word.lemma, word.audioUrl)}
          hitSlop={4}
          className="h-11 w-11 items-center justify-center rounded-full active:bg-canvas"
        >
          <Volume2 size={18} color={colors.accentDeep} />
        </Pressable>
        {row.saveMode !== 'none' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={bookmarkLabel}
            accessibilityState={{ selected: row.allSaved, disabled: !savedReady || saving }}
            disabled={!savedReady || saving}
            onPress={() => (row.allSaved ? onOpen(word) : onSave(word))}
            hitSlop={4}
            className="h-11 w-11 items-center justify-center rounded-full active:bg-canvas"
          >
            {saving ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : row.allSaved ? (
              <BookmarkCheck size={20} color={colors.accent} fill={colors.accentSoft} />
            ) : (
              <Bookmark size={20} color={colors.muted} />
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

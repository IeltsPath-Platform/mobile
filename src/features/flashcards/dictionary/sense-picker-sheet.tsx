import { Bookmark, BookmarkCheck } from 'lucide-react-native';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Sheet } from '@/src/components/ui/sheet';
import { Text } from '@/src/components/ui/text';
import type { DictionaryWord } from '@/src/features/flashcards/dictionary/dictionary-model';
import { partOfSpeechLabel } from '@/src/features/vocab/components/word-detail/sections';
import { colors } from '@/src/theme';

type Props = {
  word: DictionaryWord | null;
  savedIds: readonly string[];
  savingSenseId: string | null;
  error: string | null;
  onSave: (senseId: string) => void;
  onClose: () => void;
};

/** Lists every sense of a word so the learner saves the one they mean. */
export function SensePickerSheet({ word, savedIds, savingSenseId, error, onSave, onClose }: Props) {
  return (
    <Sheet visible={word !== null} title={word?.lemma} subtitle="Chọn nghĩa muốn lưu vào sổ từ" onClose={onClose}>
      <View className="gap-2 pb-2">
        {word?.senses.map((sense) => {
          const isSaved = savedIds.includes(sense.id);
          const saving = savingSenseId === sense.id;
          const pos = partOfSpeechLabel(sense.partOfSpeech);
          const meaning = sense.vietnameseMeaning || sense.englishDefinition || 'Chưa có nghĩa';
          return (
            <Pressable
              key={sense.id}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? `Đã lưu nghĩa: ${meaning}` : `Lưu nghĩa: ${meaning}`}
              accessibilityState={{ selected: isSaved, disabled: isSaved || savingSenseId !== null }}
              disabled={isSaved || savingSenseId !== null}
              onPress={() => onSave(sense.id)}
              className="min-h-14 flex-row items-center gap-3 rounded-2xl border border-line bg-canvas px-4 py-2 active:opacity-70"
            >
              <View className="min-w-0 flex-1 gap-0.5">
                {pos ? <Text weight="semibold" className="text-xs text-muted">{pos}</Text> : null}
                <Text numberOfLines={3} className="text-sm text-ink">{meaning}</Text>
              </View>
              {saving ? (
                <ActivityIndicator size="small" color={colors.accent} />
              ) : isSaved ? (
                <BookmarkCheck size={20} color={colors.accent} fill={colors.accentSoft} />
              ) : (
                <Bookmark size={20} color={colors.muted} />
              )}
            </Pressable>
          );
        })}
        {error ? <Text accessibilityRole="alert" className="text-sm text-danger">{error}</Text> : null}
      </View>
    </Sheet>
  );
}

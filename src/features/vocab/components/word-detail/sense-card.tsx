import { Pressable, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { levels, type UnderstandingLevel } from '@/src/features/flashcards/notebook-api';
import { SenseNoteEditor } from '@/src/features/flashcards/notes/sense-note-editor';
import { colors } from '@/src/theme';
import type { WordSense } from '../../detail-api';
import { PronunciationButton } from './pronunciation-button';
import { partOfSpeechLabel } from './sections';

const LEVEL_KEYS = Object.keys(levels) as UnderstandingLevel[];

export type SenseNotebook = {
  saved: boolean;
  ready: boolean;
  saving: boolean;
  level: UnderstandingLevel | null;
  levelBusy: boolean;
  onSave: () => void;
  onLevel: (level: UnderstandingLevel) => void;
};

export function SenseCard({ lemma, sense, index, highlighted, notebook }: {
  lemma: string; sense: WordSense; index: number; highlighted: boolean; notebook: SenseNotebook;
}) {
  const pos = partOfSpeechLabel(sense.partOfSpeech);
  const meta = [pos, sense.cefrLevel, sense.register?.toLowerCase()].filter(Boolean).join(' · ');
  const saveLabel = notebook.saved ? 'Đã lưu' : 'Lưu vào sổ từ';
  return (
    <View
      className="gap-2 rounded-2xl border bg-surface p-4"
      style={{ borderColor: highlighted ? colors.accent : colors.line, borderWidth: highlighted ? 2 : 1 }}>
      <View className="flex-row items-start gap-3">
        <View className="h-7 w-7 items-center justify-center rounded-full bg-accent-soft">
          <Text weight="bold" className="text-xs text-accent-deep">{index + 1}</Text>
        </View>
        <View className="flex-1 gap-1">
          {meta ? <Text className="text-xs italic text-muted">{meta}</Text> : null}
          {sense.vietnameseMeaning ? <Text weight="bold" className="text-base text-ink">{sense.vietnameseMeaning}</Text> : null}
          {sense.englishDefinition ? <Text className="text-sm leading-5 text-muted">{sense.englishDefinition}</Text> : null}
        </View>
      </View>

      {sense.exampleSentence ? (
        <View className="flex-row items-start gap-2 rounded-xl bg-canvas p-3">
          <View className="flex-1 gap-1">
            <Text className="text-sm italic leading-5 text-ink">{sense.exampleSentence}</Text>
            {sense.exampleTranslation ? <Text className="text-sm leading-5 text-muted">{sense.exampleTranslation}</Text> : null}
          </View>
          <PronunciationButton text={sense.exampleSentence} accessibilityLabel={`Nghe câu ví dụ: ${sense.exampleSentence}`} />
        </View>
      ) : null}
      {sense.grammarNote ? <Text className="text-xs leading-5 text-muted">{`Ngữ pháp: ${sense.grammarNote}`}</Text> : null}
      {sense.usageNote ? <Text className="text-xs leading-5 text-muted">{`Cách dùng: ${sense.usageNote}`}</Text> : null}

      <Button
        variant={notebook.saved ? 'secondary' : 'primary'}
        label={saveLabel}
        accessibilityLabel={`${saveLabel}: ${lemma}, nghĩa ${index + 1}`}
        disabled={notebook.saved || !notebook.ready || notebook.saving}
        loading={notebook.saving}
        onPress={notebook.onSave}
      />

      {notebook.saved ? (
        <View className="gap-3 border-t border-line pt-3">
          <View className="gap-1.5">
            <Text weight="bold" className="text-xs text-muted">Mức độ hiểu</Text>
            <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
              {LEVEL_KEYS.map((key) => {
                const selected = notebook.level === key;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected, disabled: notebook.levelBusy }}
                    accessibilityLabel={`Mức độ hiểu: ${levels[key]}`}
                    disabled={notebook.levelBusy || selected}
                    onPress={() => notebook.onLevel(key)}
                    className="min-h-11 justify-center rounded-xl px-3"
                    style={{ backgroundColor: selected ? colors.accentSoft : colors.canvas, borderWidth: 1, borderColor: selected ? colors.accent : colors.line }}>
                    <Text weight={selected ? 'bold' : 'medium'} className="text-sm" style={{ color: selected ? colors.accentDeep : colors.muted }}>
                      {levels[key]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <SenseNoteEditor senseId={sense.id} lemma={lemma} />
        </View>
      ) : null}
    </View>
  );
}

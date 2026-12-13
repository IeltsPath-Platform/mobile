import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Volume2 } from 'lucide-react-native';
import { useRef } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Sheet } from '@/src/components/ui/sheet';
import { Text } from '@/src/components/ui/text';
import { levels, notebookApi, type NotebookEntry, type UnderstandingLevel } from '@/src/features/flashcards/notebook-api';
import { formatRelativeDue, LEVEL_ORDER, LEVEL_TONE } from '@/src/features/flashcards/notebook/entry-helpers';
import { invalidateFlashcards } from '@/src/features/flashcards/queries';
import { vocabApi } from '@/src/features/vocab/api';
import { partOfSpeechLabel } from '@/src/features/vocab/components/word-detail/sections';
import { speakVocabularyPronunciation } from '@/src/features/vocab/pronunciation';
import { createRequestId } from '@/src/lib/request-id';
import { colors } from '@/src/theme';

/** Bottom sheet with the full notebook entry, level selector and per-word actions. */
export function NotebookEntrySheet({ entry, onClose }: { entry: NotebookEntry | null; onClose: () => void }) {
  const client = useQueryClient();
  const requestIds = useRef(new Map<string, string>());
  const setLevel = useMutation({
    mutationFn: ({ id, value, requestId }: { id: string; value: UnderstandingLevel; requestId: string }) => notebookApi.setLevel(id, value, requestId),
    onSuccess: (_, variables) => {
      requestIds.current.delete(`${variables.id}:${variables.value}`);
      return invalidateFlashcards(client);
    },
  });
  const remove = useMutation({
    mutationFn: (flashcardId: string) => vocabApi.deleteCard(flashcardId),
    onSuccess: async () => {
      onClose();
      await invalidateFlashcards(client);
    },
  });
  const busy = setLevel.isPending || remove.isPending;

  const close = () => {
    setLevel.reset();
    remove.reset();
    onClose();
  };
  const choose = (value: UnderstandingLevel) => {
    if (!entry || value === entry.level) return;
    const key = `${entry.flashcardId}:${value}`;
    const requestId = requestIds.current.get(key) ?? createRequestId();
    requestIds.current.set(key, requestId);
    setLevel.mutate({ id: entry.flashcardId, value, requestId });
  };
  const confirmRemove = () => {
    if (!entry) return;
    Alert.alert('Xoá khỏi sổ từ?', `"${entry.lemma}" sẽ bị xoá khỏi sổ từ cùng thẻ ôn tập của từ này.`, [
      { text: 'Huỷ', style: 'cancel' },
      { text: 'Xoá', style: 'destructive', onPress: () => remove.mutate(entry.flashcardId) },
    ]);
  };
  const go = (navigate: () => void) => { onClose(); navigate(); };

  const due = entry ? formatRelativeDue(entry.nextReviewAt) : null;
  const meaning = entry?.vietnameseMeaning || entry?.englishDefinition;
  const error = setLevel.error ?? remove.error;

  return (
    <Sheet
      visible={entry !== null}
      title={entry?.lemma}
      subtitle={entry ? [partOfSpeechLabel(entry.partOfSpeech), entry.cefrLevel].filter(Boolean).join(' · ') || undefined : undefined}
      onClose={close}
      dismissable={!busy}
      footer={entry ? (
        <>
          <Button label="Ôn từ này" onPress={() => go(() => router.push({ pathname: '/flashcards/study', params: { flashcardId: entry.flashcardId } }))} />
          <View className="flex-row gap-3">
            {entry.vocabularyItemId ? (
              <Button className="flex-1" variant="secondary" label="Xem chi tiết từ" onPress={() => go(() => router.push({ pathname: '/flashcards/word/[id]', params: { id: entry.vocabularyItemId, senseId: entry.vocabularySenseId } }))} />
            ) : null}
            <Button className="flex-1" variant="secondary" label="Sửa thẻ" onPress={() => go(() => router.push({ pathname: '/flashcards/card/edit', params: { cardId: entry.flashcardId } }))} />
          </View>
          <Button variant="ghost" label="Xoá khỏi sổ từ" loading={remove.isPending} disabled={busy} onPress={confirmRemove} />
        </>
      ) : undefined}
    >
      {entry && due ? (
        <View className="gap-4 pb-2">
          <View className="flex-row items-center gap-3">
            {entry.ipa ? <Text className="flex-1 text-base text-muted">{entry.ipa}</Text> : <View className="flex-1" />}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Nghe phát âm ${entry.lemma}`}
              onPress={() => void speakVocabularyPronunciation(entry.lemma, entry.pronunciationAudioReference)}
              className="h-11 w-11 items-center justify-center rounded-full bg-accent-soft"
            >
              <Volume2 size={20} color={colors.accentDeep} />
            </Pressable>
          </View>
          {meaning ? <Text className="text-lg">{meaning}</Text> : null}
          {entry.vietnameseMeaning && entry.englishDefinition ? <Text className="text-sm text-muted">{entry.englishDefinition}</Text> : null}
          {entry.exampleSentence ? <Text className="text-base italic text-muted">{entry.exampleSentence}</Text> : null}
          {entry.note ? (
            <View className="gap-1 rounded-2xl bg-canvas p-3">
              <Text weight="bold" className="text-xs text-muted">Ghi chú của bạn</Text>
              <Text>{entry.note}</Text>
            </View>
          ) : null}
          <View className="gap-2">
            <Text weight="bold">Mức độ hiểu</Text>
            <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
              {LEVEL_ORDER.map((value) => {
                const selected = value === entry.level;
                const tone = colors[LEVEL_TONE[value]];
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected, disabled: busy }}
                    disabled={busy}
                    onPress={() => choose(value)}
                    className="min-h-11 flex-row items-center gap-2 rounded-xl border px-3"
                    style={{ borderColor: selected ? tone : colors.line, backgroundColor: selected ? `${tone}26` : colors.canvas }}
                  >
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tone }} />
                    <Text weight={selected ? 'bold' : 'regular'} className="text-sm">{levels[value]}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Text weight="bold" className={due.isDue ? 'text-accent-deep' : 'text-muted'}>{due.text}</Text>
          {error ? <Text accessibilityRole="alert" className="text-sm text-danger">{error.message}</Text> : null}
        </View>
      ) : null}
    </Sheet>
  );
}

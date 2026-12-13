import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { FormAlert } from '@/src/components/ui/form-alert';
import { Sheet } from '@/src/components/ui/sheet';
import { Text } from '@/src/components/ui/text';
import { QueryState } from '@/src/features/flashcards/components/query-state';
import { notebookApi } from '@/src/features/flashcards/notebook-api';
import { invalidateFlashcards, useDebouncedSearch } from '@/src/features/flashcards/queries';
import { vocabApi } from '@/src/features/vocab/api';
import { CODE_KEYBOARD } from '@/src/lib/code-keyboard';
import { colors } from '@/src/theme';

import { importSensesToDeck, sensesOfWords, type PickedSense } from './dictionary-import';

type Props = {
  visible: boolean;
  deckId: string;
  onClose: () => void;
  /** `failed` counts words that could not be added (the rest were). */
  onImported: (added: number, failed: number) => void;
};

/** Searches the dictionary, lets the learner pick meanings and adds them to the deck as cards. */
export function DictionaryImportSheet({ visible, deckId, onClose, onImported }: Props) {
  const client = useQueryClient();
  const [input, setInput] = useState('');
  const [picked, setPicked] = useState<Map<string, PickedSense>>(() => new Map());
  const [progress, setProgress] = useState(0);
  const term = useDebouncedSearch(input);

  const close = () => {
    setInput('');
    setPicked(new Map());
    setProgress(0);
    onClose();
  };

  const search = useQuery({
    queryKey: ['vocabulary', 'search', term],
    queryFn: ({ signal }) => vocabApi.search(term, signal),
    enabled: visible && term.length >= 2,
    staleTime: 60_000,
    retry: 1,
  });
  const results = useMemo(() => sensesOfWords(search.data ?? []).slice(0, 30), [search.data]);

  const submit = useMutation({
    mutationFn: () => importSensesToDeck(
      { saveEntry: notebookApi.add, addDeckItem: (id, flashcardId) => vocabApi.addDeckItem(id, flashcardId) },
      deckId,
      [...picked.values()],
      setProgress,
    ),
    onSuccess: async (outcome) => {
      await invalidateFlashcards(client);
      if (outcome.added === 0) return;
      // Keep only the words that failed so the learner can retry them.
      setPicked(new Map(outcome.failed.map((sense) => [sense.senseId, sense])));
      if (outcome.failed.length === 0) {
        setInput('');
        setPicked(new Map());
        setProgress(0);
      }
      onImported(outcome.added, outcome.failed.length);
    },
  });

  const toggle = (sense: PickedSense) => setPicked((current) => {
    const next = new Map(current);
    if (next.has(sense.senseId)) next.delete(sense.senseId);
    else next.set(sense.senseId, sense);
    return next;
  });
  const busy = submit.isPending;
  const noneAdded = submit.isSuccess && submit.data.added === 0;

  return (
    <Sheet
      visible={visible}
      title="Thêm từ từ điển"
      subtitle="Từ cũng được lưu vào sổ tay để ôn ngắt quãng."
      onClose={close}
      dismissable={!busy}
      maxHeight="90%"
      footer={(
        <Button
          label={busy ? `Đang thêm ${progress}/${picked.size}…` : `Thêm ${picked.size} từ vào bộ`}
          loading={busy}
          disabled={!picked.size}
          onPress={() => { setProgress(0); submit.mutate(); }}
        />
      )}
    >
      <View className="gap-3 pb-2">
        <View className="min-h-12 flex-row items-center gap-2 rounded-xl border border-line bg-canvas px-3">
          <Search size={18} color={colors.muted} />
          <TextInput
            value={input}
            onChangeText={setInput}
            editable={!busy}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType={CODE_KEYBOARD}
            maxLength={100}
            returnKeyType="search"
            placeholder="Nhập từ tiếng Anh, ví dụ: achieve"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Tra từ trong từ điển"
            className="min-h-12 flex-1 text-base text-ink"
          />
        </View>
        {term.length < 2 ? <Text className="text-xs text-muted">Nhập ít nhất 2 ký tự để tìm từ.</Text> : null}
        {search.isFetching ? <QueryState pending error={null} retry={() => void search.refetch()} /> : null}
        {search.isError ? <QueryState pending={false} error={search.error} retry={() => void search.refetch()} /> : null}
        {search.isSuccess && results.length === 0 ? (
          <Text className="py-3 text-center text-sm text-muted">Không tìm thấy từ phù hợp.</Text>
        ) : null}
        {results.map((sense) => {
          const checked = picked.has(sense.senseId);
          return (
            <Pressable
              key={sense.senseId}
              disabled={busy}
              onPress={() => toggle(sense)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked, disabled: busy }}
              accessibilityLabel={`${sense.lemma}: ${sense.meaning}`}
              className="min-h-11 flex-row items-center gap-3 rounded-xl bg-canvas p-3"
            >
              <View className="flex-1">
                <Text weight="black" className="text-base text-accent-deep">
                  {sense.lemma}
                  {sense.ipa ? <Text className="text-xs text-muted">{`  ${sense.ipa}`}</Text> : null}
                </Text>
                {sense.meaning ? <Text weight="semibold" className="text-sm">{sense.meaning}</Text> : null}
                {sense.definition && sense.definition !== sense.meaning ? (
                  <Text className="text-sm leading-5 text-muted" numberOfLines={2}>{sense.definition}</Text>
                ) : null}
              </View>
              <View className="h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: checked ? colors.accent : colors.line }}>
                {checked ? <Check size={17} color="white" /> : null}
              </View>
            </Pressable>
          );
        })}
        {noneAdded ? <FormAlert message="Không thêm được từ nào. Vui lòng thử lại." /> : null}
        {submit.isError ? <FormAlert message={submit.error.message} /> : null}
      </View>
    </Sheet>
  );
}

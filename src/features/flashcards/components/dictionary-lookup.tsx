import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Check, ChevronRight, Search, Sparkles, Volume2, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, TextInput, View, type TextInputInstance } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { dictionaryApi } from '@/src/features/flashcards/dictionary-api';
import {
  EXAMPLE_SEARCH,
  hasVietnameseDiacritics,
  resolveDirection,
  splitByKeyword,
  visibleSenses,
  wordTags,
  type DictionaryDirection,
  type DictionaryWord,
} from '@/src/features/flashcards/dictionary/dictionary-model';
import { useRecentSearches } from '@/src/features/flashcards/dictionary/use-recent-searches';
import { notebookApi } from '@/src/features/flashcards/notebook-api';
import { useDebouncedSearch } from '@/src/features/flashcards/queries';
import { speakVocabularyPronunciation } from '@/src/features/vocab/pronunciation';
import { CODE_KEYBOARD } from '@/src/lib/code-keyboard';
import { colors } from '@/src/theme';
import { QueryState } from './query-state';

const DIRECTIONS: { id: DictionaryDirection; label: string; placeholder: string }[] = [
  { id: 'EN', label: 'Anh → Việt', placeholder: 'Nhập từ tiếng Anh, ví dụ: achieve' },
  { id: 'VI', label: 'Việt → Anh', placeholder: 'Nhập nghĩa tiếng Việt, ví dụ: môi trường' },
];
const SAVED_MESSAGE_MS = 3000;

/** Collapsible dictionary search that saves senses into the notebook. */
export function DictionaryLookup({
  enabled,
  onRequireLogin,
  openSignal = 0,
}: {
  enabled: boolean;
  onRequireLogin: () => void;
  /** Changing this number to a higher value opens the search (used by "Tra từ điển" buttons elsewhere). */
  openSignal?: number;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const inputRef = useRef<TextInputInstance>(null);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [chosen, setChosen] = useState<DictionaryDirection>('EN');
  const direction = resolveDirection(input, chosen);
  const term = useDebouncedSearch(input);
  // The request follows the debounced term, so accents decide the direction of what is actually sent.
  const termDirection = resolveDirection(term, chosen);
  const { recent, remember, clear } = useRecentSearches();
  const [savedMessage, setSavedMessage] = useState(false);

  // Adjusting state while rendering (not in an effect) opens the search once per new signal.
  const [handledSignal, setHandledSignal] = useState(0);
  if (openSignal > handledSignal && enabled) {
    setHandledSignal(openSignal);
    setOpen(true);
  }

  const dictionary = useInfiniteQuery({
    queryKey: ['vocabulary', 'dictionary', termDirection, term],
    queryFn: ({ pageParam, signal }) => dictionaryApi.search(term, termDirection, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled: enabled && open && term.length >= 2,
    staleTime: 60_000,
    retry: 1,
  });
  const words = useMemo<DictionaryWord[]>(
    () => dictionary.data?.pages.flatMap((page) => page.items) ?? [],
    [dictionary.data],
  );
  const total = dictionary.data?.pages[0]?.total ?? 0;
  const senseIds = useMemo(() => words.flatMap((word) => word.senses.map((sense) => sense.id)), [words]);
  const saved = useQuery({
    queryKey: ['flashcards', 'notebook', 'saved', senseIds],
    queryFn: ({ signal }) => notebookApi.saved(senseIds, signal),
    enabled: enabled && open && senseIds.length > 0,
    staleTime: 60_000,
  });
  const add = useMutation({
    mutationFn: notebookApi.add,
    onSuccess: async () => {
      setSavedMessage(true);
      await queryClient.invalidateQueries({ queryKey: ['flashcards'] });
    },
  });
  useEffect(() => {
    if (!savedMessage) return;
    const timer = setTimeout(() => setSavedMessage(false), SAVED_MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [savedMessage]);

  // Only deliberate actions count as a recent search: submitting, opening a result or saving one.
  // Partial terms typed while debouncing are not remembered.
  const rememberSearch = () => {
    const value = input.trim();
    if (value.length >= 2) remember(value);
  };

  const runSearch = (value: string) => {
    setInput(value);
    setSavedMessage(false);
  };
  const placeholder = DIRECTIONS.find((item) => item.id === direction)?.placeholder;
  // Accents force Vietnamese, so the other direction can only be offered for text without accents.
  const other = DIRECTIONS.find((item) => item.id !== direction);
  const canSwitch = other !== undefined && !hasVietnameseDiacritics(input);

  return (
    <View className="overflow-hidden rounded-2xl border border-line bg-surface">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tra từ điển"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          if (!enabled) onRequireLogin();
          else setOpen((value) => !value);
        }}
        className="min-h-14 flex-row items-center gap-3 px-4"
      >
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-accent-soft">
          <Search size={19} color={colors.accentDeep} />
        </View>
        <View className="flex-1">
          <Text weight="bold">Tra từ điển</Text>
          <Text className="text-xs text-muted">Tìm nghĩa và lưu từ để học</Text>
        </View>
        {open ? <X size={19} color={colors.muted} /> : <ChevronRight size={19} color={colors.muted} />}
      </Pressable>
      {open ? (
        <View className="gap-3 border-t border-line p-3">
          <View className="flex-row gap-2" accessibilityRole="tablist">
            {DIRECTIONS.map((item) => {
              const selected = direction === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setChosen(item.id)}
                  className="min-h-11 flex-1 items-center justify-center rounded-xl"
                  style={{ backgroundColor: selected ? colors.accentSoft : colors.canvas }}
                >
                  <Text weight="bold" className="text-sm" style={{ color: selected ? colors.accentDeep : colors.muted }}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View className="relative">
            <TextInput
              ref={inputRef}
              value={input}
              onChangeText={runSearch}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              // Vietnamese needs the normal keyboard: the code keyboard blocks Telex accents.
              keyboardType={direction === 'VI' ? 'default' : CODE_KEYBOARD}
              maxLength={100}
              returnKeyType="search"
              onSubmitEditing={rememberSearch}
              placeholder={placeholder}
              placeholderTextColor={colors.muted}
              accessibilityLabel="Tra từ trong từ điển"
              className="min-h-12 rounded-xl border border-line bg-canvas py-2 pl-3 pr-12 text-base text-ink"
            />
            {input.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Xoá từ đang nhập"
                onPress={() => {
                  runSearch('');
                  inputRef.current?.focus();
                }}
                hitSlop={6}
                className="absolute bottom-0 right-0 top-0 w-11 items-center justify-center"
              >
                <X size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>
          {input.trim().length === 0 ? (
            <View className="gap-2">
              {recent.length > 0 ? (
                <View className="flex-row items-center justify-between">
                  <Text weight="bold" className="text-xs text-muted">
                    Tìm gần đây
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Xoá lịch sử tìm kiếm"
                    onPress={clear}
                    className="min-h-11 justify-center px-2"
                  >
                    <Text className="text-xs text-accent-deep">Xoá</Text>
                  </Pressable>
                </View>
              ) : null}
              <View className="flex-row flex-wrap gap-2">
                {recent.map((item) => (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    accessibilityLabel={`Tìm lại ${item}`}
                    onPress={() => runSearch(item)}
                    className="min-h-11 justify-center rounded-xl bg-canvas px-3"
                  >
                    <Text className="text-sm">{item}</Text>
                  </Pressable>
                ))}
                {recent.length === 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Thử tra từ ${EXAMPLE_SEARCH}`}
                    onPress={() => runSearch(EXAMPLE_SEARCH)}
                    className="min-h-11 justify-center rounded-xl bg-accent-soft px-3"
                  >
                    <Text className="text-sm text-accent-deep">Thử: {EXAMPLE_SEARCH}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}
          {term.length < 2 && input.trim().length > 0 ? (
            <Text className="text-xs text-muted">Nhập ít nhất 2 ký tự để tìm từ.</Text>
          ) : null}
          {dictionary.isFetching && !dictionary.isFetchingNextPage ? (
            <QueryState pending error={null} retry={() => void dictionary.refetch()} />
          ) : null}
          {dictionary.isError ? (
            <QueryState pending={false} error={dictionary.error} retry={() => void dictionary.refetch()} />
          ) : null}
          {dictionary.isSuccess && words.length === 0 ? (
            <View className="items-center gap-2 py-3">
              <Sparkles size={20} color={colors.muted} />
              <Text className="text-sm text-muted">Chưa tìm thấy từ phù hợp.</Text>
              {canSwitch && other ? (
                <Button
                  variant="secondary"
                  label={`Thử chiều ${other.label}`}
                  accessibilityLabel={`Thử chiều ${other.label}`}
                  onPress={() => setChosen(other.id)}
                />
              ) : null}
            </View>
          ) : null}
          {words.length > 0 && (saved.isPending || saved.isError) ? (
            <QueryState pending={saved.isPending} error={saved.error} retry={() => void saved.refetch()} />
          ) : null}
          {savedMessage ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" weight="bold" className="text-sm text-success">
              Đã lưu vào sổ từ!
            </Text>
          ) : null}
          {words.map((word) => {
            const tags = wordTags(word);
            const { shown, more } = visibleSenses(word);
            return (
              <View key={word.id} className="gap-2 rounded-xl bg-canvas p-3">
                <View className="flex-row items-center gap-2">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Xem chi tiết từ ${word.lemma}`}
                    onPress={() => {
                      rememberSearch();
                      router.push({ pathname: '/flashcards/word/[id]', params: { id: word.id } });
                    }}
                    className="min-h-11 flex-1 flex-row flex-wrap items-center gap-x-2"
                  >
                    <Text weight="black" className="text-base text-accent-deep">
                      {splitByKeyword(word.lemma, term).map((part, index) => (
                        <Text key={index} weight={part.match ? 'black' : 'regular'} className="text-base text-accent-deep">
                          {part.text}
                        </Text>
                      ))}
                    </Text>
                    {word.ipa ? <Text className="text-xs text-muted">{word.ipa}</Text> : null}
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Nghe phát âm từ ${word.lemma}`}
                    onPress={() => void speakVocabularyPronunciation(word.lemma, word.audioUrl)}
                    hitSlop={6}
                    className="h-11 w-11 items-center justify-center rounded-full bg-accent-soft"
                  >
                    <Volume2 size={18} color={colors.accentDeep} />
                  </Pressable>
                </View>
                {tags.partOfSpeech || tags.cefrLevel || word.academic ? (
                  <View className="flex-row flex-wrap gap-2">
                    {tags.partOfSpeech ? <Tag label={tags.partOfSpeech.toLowerCase()} /> : null}
                    {tags.cefrLevel ? <Tag label={tags.cefrLevel} /> : null}
                    {word.academic ? <Tag label="AWL" /> : null}
                  </View>
                ) : null}
                {shown.map((sense) => {
                  const isSaved = saved.data?.includes(sense.id) ?? false;
                  return (
                    <View key={sense.id} className="gap-1.5 border-t border-line pt-2">
                      {sense.vietnameseMeaning ? (
                        <Text weight="semibold" className="text-sm">
                          {sense.vietnameseMeaning}
                        </Text>
                      ) : null}
                      {sense.englishDefinition ? (
                        <Text className="text-sm leading-5 text-muted">{sense.englishDefinition}</Text>
                      ) : null}
                      {sense.exampleSentence ? (
                        <Text className="text-xs italic leading-5 text-muted">{sense.exampleSentence}</Text>
                      ) : null}
                      <Button
                        variant={isSaved ? 'secondary' : 'primary'}
                        label={isSaved ? 'Đã lưu' : 'Lưu vào sổ từ'}
                        accessibilityLabel={`${isSaved ? 'Đã lưu' : 'Lưu vào sổ từ'}: ${word.lemma}`}
                        disabled={isSaved || !saved.isSuccess || add.isPending}
                        loading={add.isPending && add.variables === sense.id}
                        onPress={() => {
                          rememberSearch();
                          add.mutate(sense.id);
                        }}
                      />
                      {isSaved ? <Check size={16} color={colors.accentDeep} accessibilityLabel="Đã lưu" /> : null}
                    </View>
                  );
                })}
                {more > 0 ? <Text className="text-xs text-muted">+{more} nghĩa khác</Text> : null}
              </View>
            );
          })}
          {dictionary.hasNextPage ? (
            <Button
              variant="secondary"
              label={dictionary.isFetchingNextPage ? 'Đang tải thêm…' : `Xem thêm (${words.length}/${total})`}
              accessibilityLabel={`Xem thêm kết quả, đã hiện ${words.length} trên ${total}`}
              loading={dictionary.isFetchingNextPage}
              disabled={dictionary.isFetchingNextPage}
              onPress={() => void dictionary.fetchNextPage()}
            />
          ) : null}
          {add.error ? (
            <Text accessibilityRole="alert" className="text-sm text-danger">
              {add.error.message}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Tag({ label }: { label: string }) {
  return (
    <View className="rounded-full bg-surface px-2 py-0.5">
      <Text weight="bold" className="text-xs text-muted">
        {label}
      </Text>
    </View>
  );
}

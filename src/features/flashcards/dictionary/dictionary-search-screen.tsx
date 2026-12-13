import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ArrowLeft, ArrowLeftRight, CircleCheck, Search, SearchX, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, TextInput, View, type TextInputInstance } from 'react-native';
import { KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { QueryState, FlashcardSignIn } from '@/src/features/flashcards/components/query-state';
import { dictionaryApi } from '@/src/features/flashcards/dictionary-api';
import {
  EXAMPLE_SEARCHES,
  dictionaryRowModel,
  hasVietnameseDiacritics,
  resolveDirection,
  type DictionaryDirection,
  type DictionaryWord,
} from '@/src/features/flashcards/dictionary/dictionary-model';
import { DictionaryResultRow } from '@/src/features/flashcards/dictionary/dictionary-result-row';
import { SensePickerSheet } from '@/src/features/flashcards/dictionary/sense-picker-sheet';
import { useRecentSearches } from '@/src/features/flashcards/dictionary/use-recent-searches';
import { notebookApi } from '@/src/features/flashcards/notebook-api';
import { useDebouncedSearch, useFlashcardAccess } from '@/src/features/flashcards/queries';
import { CODE_KEYBOARD } from '@/src/lib/code-keyboard';
import { haptics } from '@/src/lib/haptics';
import { colors } from '@/src/theme';

const DIRECTION_LABEL: Record<DictionaryDirection, string> = { EN: 'Anh → Việt', VI: 'Việt → Anh' };
const PLACEHOLDER = 'Tìm từ tiếng Anh hoặc tiếng Việt';
const TOAST_MS = 2500;

/** Full-screen dictionary: search, scan compact results, bookmark a word into the notebook. */
export function DictionarySearchScreen({ title = 'Tra từ điển' }: { title?: string }) {
  const insets = useSafeAreaInsets();
  const enabled = useFlashcardAccess();
  const queryClient = useQueryClient();
  const inputRef = useRef<TextInputInstance>(null);
  const [input, setInput] = useState('');
  const [chosen, setChosen] = useState<DictionaryDirection>('EN');
  const [picking, setPicking] = useState<DictionaryWord | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const direction = resolveDirection(input, chosen);
  const term = useDebouncedSearch(input);
  // The request follows the debounced term, so accents decide the direction of what is actually sent.
  const termDirection = resolveDirection(term, chosen);
  const { recent, remember, clear } = useRecentSearches();
  const trimmed = input.trim();

  const dictionary = useInfiniteQuery({
    queryKey: ['vocabulary', 'dictionary', termDirection, term],
    queryFn: ({ pageParam, signal }) => dictionaryApi.search(term, termDirection, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    enabled: enabled && term.length >= 2,
    staleTime: 60_000,
    retry: 1,
  });
  const words = useMemo<DictionaryWord[]>(() => dictionary.data?.pages.flatMap((page) => page.items) ?? [], [dictionary.data]);
  const total = dictionary.data?.pages[0]?.total ?? 0;
  const senseIds = useMemo(() => words.flatMap((word) => word.senses.map((sense) => sense.id)), [words]);
  const saved = useQuery({
    queryKey: ['flashcards', 'notebook', 'saved', senseIds],
    queryFn: ({ signal }) => notebookApi.saved(senseIds, signal),
    enabled: enabled && senseIds.length > 0,
    staleTime: 60_000,
  });
  const savedIds = useMemo(() => saved.data ?? [], [saved.data]);
  const add = useMutation({
    mutationFn: notebookApi.add,
    onSuccess: async () => {
      haptics.success();
      setToast('Đã lưu vào sổ từ');
      await queryClient.invalidateQueries({ queryKey: ['flashcards'] });
    },
    onError: () => haptics.error(),
  });
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  // Only deliberate actions count as a recent search: submitting, opening a result or saving one.
  const rememberSearch = useCallback(() => {
    if (trimmed.length >= 2) remember(trimmed);
  }, [trimmed, remember]);

  const open = useCallback(
    (word: DictionaryWord) => {
      rememberSearch();
      router.push({ pathname: '/flashcards/word/[id]', params: { id: word.id } });
    },
    [rememberSearch],
  );
  const save = useCallback(
    (word: DictionaryWord) => {
      const model = dictionaryRowModel(word);
      if (model.saveMode === 'none') return;
      rememberSearch();
      add.reset();
      if (model.saveMode === 'multi') setPicking(word);
      else add.mutate(word.senses[0].id);
    },
    [add, rememberSearch],
  );

  const runSearch = (value: string) => {
    setInput(value);
    setToast(null);
  };
  const other: DictionaryDirection = direction === 'EN' ? 'VI' : 'EN';
  // Accents force Vietnamese, so the other direction can only be offered for text without accents.
  const canSwitch = !hasVietnameseDiacritics(input);
  const savingWordId = add.isPending ? words.find((word) => word.senses.some((sense) => sense.id === add.variables))?.id : undefined;
  const pickedWord = picking ? (words.find((word) => word.id === picking.id) ?? picking) : null;

  if (!enabled) {
    return (
      <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
        <View className="min-h-[58px] flex-row items-center gap-3 px-4">
          <BackButton />
          <Text weight="extrabold" accessibilityRole="header" className="text-base">{title}</Text>
        </View>
        <FlashcardSignIn />
      </View>
    );
  }

  const idle = trimmed.length === 0;
  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-canvas">
      <View
        className="gap-2 border-b border-line bg-surface px-4 pb-3"
        style={{ paddingTop: insets.top + 8 }}
        onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
      >
        <View className="flex-row items-center gap-3">
          <BackButton />
          <View className="min-h-12 flex-1 flex-row items-center rounded-2xl border border-line bg-canvas pl-3">
            <Search size={18} color={colors.muted} />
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
              placeholder={PLACEHOLDER}
              placeholderTextColor={colors.muted}
              accessibilityLabel="Tra từ trong từ điển"
              className="min-h-12 flex-1 px-2 py-2 text-base text-ink"
            />
            {input.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Xoá từ đang nhập"
                onPress={() => {
                  runSearch('');
                  inputRef.current?.focus();
                }}
                hitSlop={4}
                className="h-11 w-11 items-center justify-center"
              >
                <X size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>
        </View>
        <View className="flex-row items-center gap-2 pl-14">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Chiều tra từ: ${DIRECTION_LABEL[direction]}. Chạm để đổi sang ${DIRECTION_LABEL[other]}`}
            accessibilityState={{ disabled: !canSwitch }}
            disabled={!canSwitch}
            onPress={() => setChosen(other)}
            hitSlop={{ top: 4, bottom: 4 }}
            className="min-h-11 flex-row items-center gap-2 rounded-full bg-accent-soft px-4"
          >
            <Text weight="bold" className="text-sm text-accent-deep">{DIRECTION_LABEL[direction]}</Text>
            <ArrowLeftRight size={14} color={colors.accentDeep} />
          </Pressable>
          {!canSwitch ? <Text className="flex-1 text-xs text-muted">Có dấu nên tìm theo tiếng Việt</Text> : null}
        </View>
      </View>

      {idle ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 p-4">
          {recent.length > 0 ? (
            <View className="gap-1">
              <View className="flex-row items-center justify-between">
                <Text weight="bold" className="text-sm text-muted">Tìm gần đây</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Xoá lịch sử tìm kiếm" onPress={clear} className="min-h-11 justify-center px-2">
                  <Text weight="semibold" className="text-sm text-accent-deep">Xoá</Text>
                </Pressable>
              </View>
              <View className="flex-row flex-wrap gap-2">
                {recent.map((item) => (
                  <Chip key={item} label={item} accessibilityLabel={`Tìm lại ${item}`} onPress={() => runSearch(item)} />
                ))}
              </View>
            </View>
          ) : (
            <View className="gap-2">
              <Text weight="bold" className="text-sm text-muted">Thử tra</Text>
              <View className="flex-row flex-wrap gap-2">
                {EXAMPLE_SEARCHES.map((item) => (
                  <Chip key={item} label={item} accent accessibilityLabel={`Thử tra từ ${item}`} onPress={() => runSearch(item)} />
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      ) : term.length < 2 ? (
        <Text className="px-4 pt-4 text-sm text-muted">Nhập ít nhất 2 ký tự để tìm từ.</Text>
      ) : (
        <FlatList
          data={words}
          keyExtractor={(word) => word.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ padding: 16, paddingBottom: 96, flexGrow: 1 }}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (dictionary.hasNextPage && !dictionary.isFetchingNextPage) void dictionary.fetchNextPage();
          }}
          renderItem={({ item }) => (
            <DictionaryResultRow
              word={item}
              keyword={term}
              savedIds={savedIds}
              savedReady={saved.isSuccess}
              saving={savingWordId === item.id}
              onOpen={open}
              onSave={save}
            />
          )}
          ListHeaderComponent={
            <View>
              {dictionary.isError ? <QueryState pending={false} error={dictionary.error} retry={() => void dictionary.refetch()} /> : null}
              {saved.isError && words.length > 0 ? <QueryState pending={false} error={saved.error} retry={() => void saved.refetch()} /> : null}
              {words.length > 0 && total > 0 ? <Text className="mb-2 text-xs text-muted">{`${total} kết quả`}</Text> : null}
              {add.error && !picking ? <Text accessibilityRole="alert" className="mb-2 text-sm text-danger">{add.error.message}</Text> : null}
            </View>
          }
          ListEmptyComponent={
            dictionary.isPending || (dictionary.isFetching && !dictionary.isError) ? (
              <ActivityIndicator className="py-10" color={colors.accent} />
            ) : dictionary.isSuccess ? (
              <View className="items-center gap-3 py-10">
                <SearchX size={32} color={colors.muted} />
                <Text weight="bold">Chưa tìm thấy từ phù hợp</Text>
                <Text className="text-center text-sm text-muted">Kiểm tra lại chính tả hoặc thử tra theo chiều khác.</Text>
                {canSwitch ? (
                  <Button variant="secondary" label={`Thử chiều ${DIRECTION_LABEL[other]}`} accessibilityLabel={`Thử chiều ${DIRECTION_LABEL[other]}`} onPress={() => setChosen(other)} />
                ) : null}
              </View>
            ) : undefined
          }
          ListFooterComponent={
            dictionary.hasNextPage ? (
              <Button
                variant="secondary"
                label={dictionary.isFetchingNextPage ? 'Đang tải thêm…' : `Xem thêm (${words.length}/${total})`}
                accessibilityLabel={`Xem thêm kết quả, đã hiện ${words.length} trên ${total}`}
                loading={dictionary.isFetchingNextPage}
                disabled={dictionary.isFetchingNextPage}
                onPress={() => void dictionary.fetchNextPage()}
              />
            ) : undefined
          }
        />
      )}

      {/* Anchored under the search bar: the keyboard is usually open here and would hide a bottom toast. */}
      {toast ? (
        <View pointerEvents="none" className="absolute inset-x-4 items-center" style={{ top: headerHeight + 8 }}>
          <View
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            className="flex-row items-center gap-2 rounded-full border border-line bg-surface px-4 py-3"
            style={{ elevation: 4 }}
          >
            <CircleCheck size={18} color={colors.success} />
            <Text weight="bold" className="text-sm">{toast}</Text>
          </View>
        </View>
      ) : null}

      <SensePickerSheet
        word={pickedWord}
        savedIds={savedIds}
        savingSenseId={add.isPending && typeof add.variables === 'string' ? add.variables : null}
        error={add.error?.message ?? null}
        onSave={(senseId) => add.mutate(senseId)}
        onClose={() => {
          setPicking(null);
          add.reset();
        }}
      />
    </KeyboardAvoidingView>
  );
}

function BackButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Quay lại"
      hitSlop={6}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/flashcards'))}
      className="h-11 w-11 items-center justify-center rounded-full bg-canvas active:opacity-70"
    >
      <ArrowLeft size={20} color={colors.ink} strokeWidth={2.2} />
    </Pressable>
  );
}

function Chip({ label, onPress, accessibilityLabel, accent = false }: { label: string; onPress: () => void; accessibilityLabel: string; accent?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className={`min-h-11 justify-center rounded-full border border-line px-4 active:opacity-70 ${accent ? 'bg-accent-soft' : 'bg-surface'}`}
    >
      <Text weight="semibold" className={`text-sm ${accent ? 'text-accent-deep' : 'text-ink'}`}>{label}</Text>
    </Pressable>
  );
}

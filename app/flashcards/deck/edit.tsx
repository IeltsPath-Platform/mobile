import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeftRight, FileUp, ImagePlus, Plus, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { BackHeader } from '@/src/components/navigation/back-header';
import { Button } from '@/src/components/ui/button';
import { FormAlert } from '@/src/components/ui/form-alert';
import { Text } from '@/src/components/ui/text';
import { invalidateFlashcards } from '@/src/features/flashcards/queries';
import { appendImported, parseBulkCards } from '@/src/features/flashcards/deck-editor/bulk-parse';
import { CardRowEditor } from '@/src/features/flashcards/deck-editor/card-row-editor';
import {
  emptyRow,
  planSave,
  planSize,
  swapRows,
  TOPIC_SUGGESTIONS,
  validateRows,
  type EditorRow,
} from '@/src/features/flashcards/deck-editor/editor-rows';
import { executeSavePlan } from '@/src/features/flashcards/deck-editor/execute-save';
import { loadDeckForEdit } from '@/src/features/flashcards/deck-editor/load-deck';
import { vocabApi, type Flashcard } from '@/src/features/vocab/api';
import { safeErrorMessage } from '@/src/lib/error-message';
import { colors } from '@/src/theme';

const input =
  'mt-2 min-h-12 rounded-2xl border border-line bg-surface px-4 py-3 text-base text-ink';

export default function EditDeckScreen() {
  const { deckId: routeDeckId } = useLocalSearchParams<{ deckId?: string }>();
  const client = useQueryClient();
  const editing = Boolean(routeDeckId);
  const loaded = useQuery({
    queryKey: ['flashcards', 'deck-editor', routeDeckId],
    queryFn: ({ signal }) => loadDeckForEdit(routeDeckId!, signal),
    enabled: editing,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnMount: 'always',
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [coverKey, setCoverKey] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [rows, setRows] = useState<EditorRow[]>(() => [emptyRow(), emptyRow(), emptyRow()]);
  const [original, setOriginal] = useState<Flashcard[]>([]);
  // The deck created by a first save that failed half way: later saves update it instead of creating another.
  const [createdDeckId, setCreatedDeckId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const hydratedId = useRef<string | null>(null);

  useEffect(() => {
    const data = loaded.data;
    if (data && hydratedId.current !== data.deck.id) {
      hydratedId.current = data.deck.id;
      setName(data.deck.name);
      setDescription(data.deck.description ?? '');
      setCoverKey(data.deck.coverImageKey ?? null);
      setCoverUrl(data.deck.coverImageUrl ?? '');
      setOriginal(data.cards);
      setRows(data.rows);
    }
  }, [loaded.data]);

  const targetDeckId = routeDeckId ?? createdDeckId;
  const validation = useMemo(() => validateRows(name, rows), [name, rows]);
  const parsedImport = useMemo(() => (importOpen ? parseBulkCards(importText) : []), [importOpen, importText]);

  const changeRow = useCallback(
    (rowId: string, patch: Partial<Pick<EditorRow, 'front' | 'back' | 'example'>>) =>
      setRows((list) => list.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row))),
    [],
  );
  const removeRow = useCallback(
    (rowId: string) => setRows((list) => (list.length > 1 ? list.filter((row) => row.rowId !== rowId) : list)),
    [],
  );
  const addRow = () => setRows((list) => [...list, emptyRow()]);

  const importRows = () => {
    if (!parsedImport.length) return;
    setRows((list) => appendImported(list, parsedImport));
    setImportText('');
    setImportOpen(false);
  };

  const pickCover = async () => {
    try {
      setError('');
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Cần quyền truy cập thư viện ảnh để chọn ảnh.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.82,
        preferredAssetRepresentationMode:
          ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (result.canceled) return;
      const file = result.assets[0];
      const type = file.mimeType?.toLowerCase() ?? 'image/jpeg';
      if (!type.startsWith('image/')) {
        setError('Tệp đã chọn không phải ảnh.');
        return;
      }
      if ((file.fileSize ?? 0) > 20 * 1024 * 1024) {
        setError('Ảnh gốc cần nhỏ hơn 20 MB.');
        return;
      }
      setUploadingCover(true);
      const extension = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
      const baseName = file.fileName?.replace(/\.[^.]+$/, '') || `deck-cover-${Date.now()}`;
      const uploaded = await vocabApi.uploadImage({ uri: file.uri, name: `${baseName}.${extension}`, type });
      setCoverKey(uploaded.key);
      setCoverUrl(uploaded.url);
    } catch (e) {
      setError(safeErrorMessage(e, 'Không tải được ảnh. Vui lòng thử lại.'));
    } finally {
      setUploadingCover(false);
    }
  };

  const save = async (studyAfter: boolean) => {
    setSubmitted(true);
    setError('');
    if (saving || uploadingCover || validation.formError) return;
    setSaving(true);
    let deckId = targetDeckId;
    try {
      setProgress('Đang lưu bộ thẻ…');
      const draft = { name: name.trim(), description: description.trim() || null, coverImageKey: coverKey };
      const deck = deckId ? await vocabApi.updateDeck(deckId, draft) : await vocabApi.createDeck(draft);
      deckId = deck.id;
      setCreatedDeckId(deck.id);
    } catch (e) {
      setSaving(false);
      setProgress('');
      setError(safeErrorMessage(e, 'Không lưu được bộ thẻ. Vui lòng thử lại.'));
      return;
    }
    const plan = planSave(validation.filled, original);
    const total = planSize(plan);
    const outcome = await executeSavePlan(vocabApi, deckId, plan, rows, original, (done) =>
      setProgress(`Đang lưu thẻ ${done}/${total}…`),
    );
    setRows(outcome.rows);
    setOriginal(outcome.original);
    void invalidateFlashcards(client, true);
    if (outcome.failed > 0) {
      setSaving(false);
      setProgress('');
      setError(
        `Đã lưu một phần: còn ${outcome.failed}/${total} thay đổi chưa lưu được. ${safeErrorMessage(outcome.lastError, 'Vui lòng thử lại.')} Bấm lưu lại để tiếp tục, các thẻ đã lưu sẽ không bị trùng.`,
      );
      return;
    }
    if (studyAfter) router.replace({ pathname: '/flashcards/deck/learn', params: { deckId } });
    else router.replace({ pathname: '/flashcards/deck/[deckId]', params: { deckId } });
  };

  const loadingDeck = Boolean(editing && loaded.isPending);
  const busy = saving || uploadingCover || loadingDeck || Boolean(editing && !loaded.data);
  const showErrors = submitted && !saving;
  return (
    <View className="flex-1 bg-canvas">
      <BackHeader title={editing ? 'Chỉnh sửa bộ thẻ' : 'Tạo bộ thẻ mới'} fallbackHref="/(tabs)/flashcards" />
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="px-5 pb-12 pt-3"
          showsVerticalScrollIndicator={false}
        >
          {loaded.isError ? (
            <View className="mb-4 gap-3">
              <FormAlert tone="error" message={loaded.error.message} />
              <Button label="Thử lại" variant="secondary" onPress={() => void loaded.refetch()} />
            </View>
          ) : null}
          <View className="rounded-3xl border border-line bg-surface p-4">
            <Text className="text-sm" weight="bold">
              Tên bộ thẻ
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Ví dụ: Environment – Writing Task 2"
              placeholderTextColor={colors.muted}
              maxLength={150}
              returnKeyType="next"
              accessibilityLabel="Tên bộ thẻ"
              className={input}
            />
            {showErrors && !name.trim() ? (
              <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">
                Nhập tên bộ thẻ để lưu.
              </Text>
            ) : null}
            {!editing ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerClassName="gap-2 pt-3"
                accessibilityLabel="Gợi ý chủ đề IELTS"
              >
                {TOPIC_SUGGESTIONS.map((topic) => (
                  <Pressable
                    key={topic}
                    accessibilityRole="button"
                    accessibilityState={{ selected: name === topic }}
                    onPress={() => setName(topic)}
                    className={`min-h-11 justify-center rounded-full border px-4 ${
                      name === topic ? 'border-accent bg-accent-soft' : 'border-line bg-canvas'
                    }`}
                  >
                    <Text className="text-sm" weight="bold">
                      {topic}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
            <Text className="mt-5 text-sm" weight="bold">
              Mô tả <Text className="text-muted">· không bắt buộc</Text>
            </Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Bạn muốn ôn tập điều gì?"
              placeholderTextColor={colors.muted}
              multiline
              maxLength={2000}
              textAlignVertical="top"
              className={`${input} min-h-24`}
            />
            <Text className="mt-5 text-sm" weight="bold">
              Ảnh bìa <Text className="text-muted">· không bắt buộc</Text>
            </Text>
            {coverUrl ? (
              <View className="mt-2 overflow-hidden rounded-2xl">
                <Image
                  source={{ uri: coverUrl }}
                  accessibilityLabel="Ảnh bìa bộ thẻ"
                  style={{ height: 160, width: '100%' }}
                  contentFit="cover"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Xóa ảnh bìa"
                  onPress={() => {
                    setCoverKey(null);
                    setCoverUrl('');
                  }}
                  className="absolute right-2 top-2 h-11 w-11 items-center justify-center rounded-full bg-black/60"
                >
                  <X color="white" size={19} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Thêm ảnh bìa"
                disabled={uploadingCover}
                onPress={() => void pickCover()}
                className="mt-2 min-h-[58px] flex-row items-center justify-center gap-2 rounded-2xl border border-dashed border-accent bg-accent-soft"
              >
                {uploadingCover ? (
                  <ActivityIndicator color={colors.accent} />
                ) : (
                  <ImagePlus size={19} color={colors.accent} />
                )}
                <Text weight="bold" className="text-accent">
                  {uploadingCover ? 'Đang tải ảnh…' : 'Thêm ảnh bìa'}
                </Text>
              </Pressable>
            )}
          </View>

          <View className="mt-6 flex-row items-center justify-between gap-2">
            <Text className="text-xl" weight="black">
              Thẻ
            </Text>
            <Text className="flex-1 text-sm text-muted">{validation.filled.length} thẻ hợp lệ</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nhập nhiều thẻ"
              accessibilityState={{ expanded: importOpen }}
              onPress={() => setImportOpen((open) => !open)}
              className="min-h-11 flex-row items-center gap-2 rounded-xl border border-line bg-surface px-3"
            >
              <FileUp size={17} color={colors.accentDeep} />
              <Text weight="bold" className="text-accent-deep">
                Nhập
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đảo thuật ngữ và định nghĩa"
              onPress={() => setRows(swapRows)}
              className="h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface"
            >
              <ArrowLeftRight size={18} color={colors.accentDeep} />
            </Pressable>
          </View>

          {importOpen ? (
            <View className="mt-3 rounded-2xl border border-line bg-surface p-4">
              <Text className="text-sm leading-5 text-muted">
                Mỗi dòng một thẻ, ngăn cách thuật ngữ và định nghĩa bằng Tab, “ - ”, “:” hoặc “=”.
              </Text>
              <TextInput
                value={importText}
                onChangeText={setImportText}
                multiline
                autoCapitalize="none"
                textAlignVertical="top"
                placeholder={'pollution - ô nhiễm\nrenewable: có thể tái tạo'}
                placeholderTextColor={colors.muted}
                accessibilityLabel="Nội dung cần nhập"
                className={`${input} min-h-32`}
              />
              <Text className="mt-2 text-sm text-muted">{parsedImport.length} thẻ đọc được</Text>
              {parsedImport.slice(0, 3).map((card, index) => (
                <Text key={`${card.front}-${index}`} className="mt-1 text-sm" numberOfLines={1}>
                  {card.front} → {card.back}
                </Text>
              ))}
              <View className="mt-3 flex-row gap-3">
                <Button className="flex-1" variant="secondary" label="Hủy" onPress={() => setImportOpen(false)} />
                <Button className="flex-1" label="Thêm vào danh sách" disabled={!parsedImport.length} onPress={importRows} />
              </View>
            </View>
          ) : null}

          {rows.map((row, index) => (
            <CardRowEditor
              key={row.rowId}
              row={row}
              index={index}
              disabled={saving}
              error={showErrors ? validation.rowErrors[row.rowId] : undefined}
              onChange={changeRow}
              onRemove={removeRow}
            />
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Thêm thẻ"
            disabled={saving}
            onPress={addRow}
            className="mt-3 min-h-12 flex-row items-center justify-center gap-2 rounded-2xl border border-dashed border-accent bg-accent-soft"
          >
            <Plus size={19} color={colors.accent} />
            <Text weight="bold" className="text-accent">
              Thêm thẻ
            </Text>
          </Pressable>

          {showErrors && validation.formError ? (
            <View className="mt-4">
              <FormAlert tone="error" message={validation.formError} />
            </View>
          ) : null}
          {error ? (
            <View className="mt-4">
              <FormAlert tone="error" message={error} />
            </View>
          ) : null}
          {progress ? (
            <Text accessibilityLiveRegion="polite" className="mt-3 text-center text-sm text-muted">
              {progress}
            </Text>
          ) : null}
          <View className="mt-5 gap-3">
            <Button
              label={editing || createdDeckId ? 'Lưu' : 'Tạo bộ thẻ'}
              variant="secondary"
              loading={saving}
              disabled={busy}
              onPress={() => void save(false)}
            />
            <Button
              label={editing || createdDeckId ? 'Lưu và học' : 'Tạo và học'}
              loading={saving}
              disabled={busy}
              onPress={() => void save(true)}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

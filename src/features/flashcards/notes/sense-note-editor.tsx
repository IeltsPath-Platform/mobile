import { TextInput, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

import { NOTE_MAX_LENGTH, noteStatusLabel } from './note-model';
import { useSenseNote } from './use-sense-note';

/** Personal note (up to 300 characters) of one saved sense; saves itself shortly after typing stops. */
export function SenseNoteEditor({ senseId, lemma, enabled = true }: { senseId: string; lemma: string; enabled?: boolean }) {
  const note = useSenseNote(senseId, enabled);
  return (
    <View className="gap-1.5">
      <View className="flex-row items-center justify-between">
        <Text weight="bold" className="text-xs text-muted">Ghi chú của tôi</Text>
        <Text
          accessibilityLiveRegion="polite"
          className="text-xs"
          style={{ color: note.status === 'error' ? colors.danger : note.status === 'saved' ? colors.success : colors.muted }}>
          {noteStatusLabel(note.status, note.body.length)}
        </Text>
      </View>
      <TextInput
        value={note.body}
        onChangeText={note.change}
        editable={!note.loading}
        multiline
        maxLength={NOTE_MAX_LENGTH}
        textAlignVertical="top"
        placeholder="Thêm mẹo nhớ, ví dụ cá nhân hoặc lưu ý..."
        placeholderTextColor={colors.muted}
        accessibilityLabel={`Ghi chú cho từ ${lemma}`}
        className="min-h-20 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
      />
      {note.loadError ? (
        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 text-xs text-danger">Không tải được ghi chú.</Text>
          <Button label="Thử lại" variant="secondary" onPress={note.retry} />
        </View>
      ) : null}
    </View>
  );
}

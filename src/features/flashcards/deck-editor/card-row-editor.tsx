import { Trash2 } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

import type { EditorRow } from './editor-rows';

const field = 'mt-1 min-h-11 rounded-xl border border-line bg-canvas px-3 py-2 text-base text-ink';

type Props = {
  row: EditorRow;
  index: number;
  error?: string;
  disabled: boolean;
  onChange: (rowId: string, patch: Partial<Pick<EditorRow, 'front' | 'back' | 'example'>>) => void;
  onRemove: (rowId: string) => void;
};

/** One card of the deck editor: term, definition and an optional example. */
export const CardRowEditor = memo(function CardRowEditor({ row, index, error, disabled, onChange, onRemove }: Props) {
  return (
    <View className={`mt-3 rounded-2xl border bg-surface p-4 ${error ? 'border-danger' : 'border-line'}`}>
      <View className="flex-row items-center justify-between">
        <Text weight="bold" className="text-sm text-muted">Thẻ {index + 1}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Xóa thẻ ${index + 1}`}
          disabled={disabled}
          onPress={() => onRemove(row.rowId)}
          className="-mr-2 h-11 w-11 items-center justify-center"
        >
          <Trash2 size={18} color={colors.danger} />
        </Pressable>
      </View>
      <Text className="text-xs text-muted">Thuật ngữ</Text>
      <TextInput
        value={row.front}
        onChangeText={(front) => onChange(row.rowId, { front })}
        editable={!disabled}
        maxLength={500}
        multiline
        autoCapitalize="none"
        placeholder="Ví dụ: pollution"
        placeholderTextColor={colors.muted}
        accessibilityLabel={`Thuật ngữ của thẻ ${index + 1}`}
        className={field}
      />
      <Text className="mt-3 text-xs text-muted">Định nghĩa</Text>
      <TextInput
        value={row.back}
        onChangeText={(back) => onChange(row.rowId, { back })}
        editable={!disabled}
        maxLength={2000}
        multiline
        placeholder="Ví dụ: ô nhiễm"
        placeholderTextColor={colors.muted}
        accessibilityLabel={`Định nghĩa của thẻ ${index + 1}`}
        className={field}
      />
      <Text className="mt-3 text-xs text-muted">Ví dụ · không bắt buộc</Text>
      <TextInput
        value={row.example}
        onChangeText={(example) => onChange(row.rowId, { example })}
        editable={!disabled}
        maxLength={1000}
        multiline
        placeholder="Câu ví dụ"
        placeholderTextColor={colors.muted}
        accessibilityLabel={`Câu ví dụ của thẻ ${index + 1}`}
        className={field}
      />
      {error ? (
        <Text accessibilityRole="alert" className="mt-2 text-sm text-danger">{error}</Text>
      ) : null}
    </View>
  );
});

import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { BackHeader } from '@/src/components/navigation/back-header';
import { Text } from '@/src/components/ui/text';
import { DictionaryLookup } from '@/src/features/flashcards/components/dictionary-lookup';
import { FlashcardSignIn } from '@/src/features/flashcards/components/query-state';
import { useFlashcardAccess } from '@/src/features/flashcards/queries';

/** Opens the shared dictionary search (EN/VI, recent searches, save to notebook) already expanded. */
const OPEN_SIGNAL = 1;

export default function NotebookAddScreen() {
  const enabled = useFlashcardAccess();
  return (
    <View className="flex-1 bg-canvas">
      <BackHeader title="Thêm từ vào sổ" fallbackHref="/flashcards/notebook" />
      {!enabled ? (
        <FlashcardSignIn />
      ) : (
        <ScrollView contentContainerClassName="gap-3 px-5 pb-10" keyboardShouldPersistTaps="handled">
          <Text className="text-sm text-muted">
            Chọn đúng nghĩa bạn muốn học. Từ đã lưu sẽ không được tạo lại.
          </Text>
          <DictionaryLookup
            enabled={enabled}
            openSignal={OPEN_SIGNAL}
            onRequireLogin={() => router.push('/(auth)/login')}
          />
        </ScrollView>
      )}
    </View>
  );
}

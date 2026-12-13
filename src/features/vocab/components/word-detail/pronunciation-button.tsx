import { Volume2 } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { speakVocabularyPronunciation } from '@/src/features/vocab/pronunciation';
import { colors } from '@/src/theme';

/** Plays the recording, or reads the text aloud when there is none. */
export function PronunciationButton({ text, audioUrl, label, accessibilityLabel }: {
  text: string; audioUrl?: string | null; label?: string; accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      onPress={() => void speakVocabularyPronunciation(text, audioUrl)}
      className="min-h-11 min-w-11 flex-row items-center justify-center gap-1 rounded-full bg-accent-soft px-3 active:opacity-70">
      <Volume2 size={16} color={colors.accentDeep} />
      {label ? <Text weight="bold" className="text-xs text-accent-deep">{label}</Text> : null}
    </Pressable>
  );
}

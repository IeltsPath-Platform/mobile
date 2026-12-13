import { Check, X } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { haptics } from '@/src/lib/haptics';
import { colors } from '@/src/theme';

type ChoiceListProps = {
  choices: readonly string[];
  /** The right option; revealed once `picked` is set. */
  answer: string;
  picked: string | null;
  onPick: (choice: string) => void;
  /** Keeps the options tappable while the answer is still open (Test mode). */
  reveal?: boolean;
  disabled?: boolean;
};

/** Stacked full-width options: each row is a 56pt+ touch target that shows right/wrong after picking. */
export function ChoiceList({ choices, answer, picked, onPick, reveal = true, disabled = false }: ChoiceListProps) {
  const locked = disabled || (reveal && picked !== null);
  return (
    <View className="gap-3" accessibilityRole="radiogroup">
      {choices.map((choice) => {
        const isPicked = picked === choice;
        const showRight = reveal && picked !== null && choice === answer;
        const showWrong = reveal && isPicked && choice !== answer;
        const border = showRight ? colors.success : showWrong ? colors.danger : isPicked ? colors.accent : colors.line;
        const background = showRight ? colors.successSoft : showWrong ? colors.dangerSoft : isPicked ? colors.accentSoft : colors.surface;
        return (
          <Pressable
            key={choice}
            accessibilityRole="radio"
            accessibilityLabel={choice}
            accessibilityState={{ checked: isPicked, disabled: locked }}
            disabled={locked}
            onPress={() => {
              haptics.select();
              onPick(choice);
            }}
            className="min-h-14 flex-row items-center gap-3 rounded-2xl px-4 py-3 active:opacity-80"
            style={{ borderWidth: 2, borderColor: border, backgroundColor: background }}>
            <Text weight="semibold" className="flex-1 text-base leading-6 text-ink">
              {choice}
            </Text>
            {showRight ? <Check size={20} color={colors.success} /> : null}
            {showWrong ? <X size={20} color={colors.danger} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

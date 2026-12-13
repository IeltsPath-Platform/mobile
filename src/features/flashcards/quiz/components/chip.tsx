import { Pressable } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

type ChipProps = { label: string; selected: boolean; onPress: () => void };

/** Toggle chip for option groups; 44pt tall with the selected state exposed to screen readers. */
export function Chip({ label, selected, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      className="min-h-11 items-center justify-center rounded-full px-4 active:opacity-80"
      style={{ borderWidth: 2, borderColor: selected ? colors.accent : colors.line, backgroundColor: selected ? colors.accentSoft : colors.surface }}>
      <Text weight="bold" className="text-sm" style={{ color: selected ? colors.accentDeep : colors.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

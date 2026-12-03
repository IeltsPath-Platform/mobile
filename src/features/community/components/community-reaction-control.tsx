import { Share2 } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import type { ReactionType } from '@/src/features/community/api';
import { CHEER_REACTIONS, HEART_REACTION, type ReactionMeta } from '@/src/features/community/reaction-meta';
import { haptics } from '@/src/lib/haptics';
import { colors } from '@/src/theme';
import { CommunityIcon } from './community-icon';

type Props = {
  counts: Record<string, number>;
  selected?: ReactionType | null;
  onSelect: (reaction: ReactionType) => void;
  onShare: () => void;
};

/** Heart with its count and the share button on one line, the three cheers below. Tapping the active reaction removes it. */
export function CommunityReactionControl({ counts, selected, onSelect, onShare }: Props) {
  const press = (type: ReactionType) => { haptics.tap(); onSelect(type); };
  const heartActive = selected === HEART_REACTION.type;
  const heartCount = counts[HEART_REACTION.type] ?? 0;

  return (
    <View>
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => press(HEART_REACTION.type)}
          className="min-h-11 flex-row items-center gap-1.5 rounded-full px-3 active:opacity-60"
          style={{ backgroundColor: heartActive ? colors.reaction.love + '22' : 'transparent' }}
          accessibilityRole="button"
          accessibilityState={{ selected: heartActive }}
          accessibilityLabel={`${heartActive ? 'Bỏ thích' : 'Thích'}${heartCount > 0 ? `, ${heartCount} lượt` : ''}`}>
          <CommunityIcon name="heart" size={24} muted={!heartActive} />
          <Text weight="extrabold" className="text-[15px]" style={{ color: heartActive ? colors.reaction.love : colors.muted }}>{heartCount}</Text>
        </Pressable>
        <Pressable
          onPress={() => { haptics.tap(); onShare(); }}
          className="h-11 w-11 items-center justify-center rounded-full active:opacity-60"
          accessibilityRole="button"
          accessibilityLabel="Chia sẻ thành tích">
          <Share2 size={21} color={colors.muted} />
        </Pressable>
      </View>
      <View className="mt-1 flex-row flex-wrap gap-2 px-1">
        {CHEER_REACTIONS.map((reaction) => (
          <CheerChip key={reaction.type} reaction={reaction} count={counts[reaction.type] ?? 0} active={selected === reaction.type} onPress={() => press(reaction.type)} />
        ))}
      </View>
    </View>
  );
}

function CheerChip({ reaction, count, active, onPress }: { reaction: ReactionMeta; count: number; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className="min-h-10 flex-row items-center gap-1.5 rounded-2xl px-3 active:opacity-70"
      style={{ borderWidth: 2, borderBottomWidth: 3, borderColor: active ? colors.accent : colors.line, borderBottomColor: active ? colors.accentShade : colors.edge, backgroundColor: active ? colors.accentSoft : colors.surface }}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${active ? 'Bỏ ' : ''}${reaction.label}${count > 0 ? `, ${count} lượt` : ''}`}>
      <CommunityIcon name={reaction.icon} size={18} muted={!active} />
      <Text weight="bold" className="text-[13px]" style={{ color: active ? colors.accentDeep : colors.muted }}>{reaction.label}{count > 0 ? ` ${count}` : ''}</Text>
    </Pressable>
  );
}

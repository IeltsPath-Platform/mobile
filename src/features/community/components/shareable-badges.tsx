import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Megaphone } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { communityApi } from '@/src/features/community/api';
import { describeShare } from '@/src/features/community/share-cards';
import { gamificationApi } from '@/src/features/progress/gamification-api';
import { safeErrorMessage } from '@/src/lib/error-message';
import { haptics } from '@/src/lib/haptics';
import { colors } from '@/src/theme';
import { CommunityIcon } from './community-icon';

/** Badges the learner holds, each with a button that posts a card for it to the community feed. */
export function ShareableBadges() {
  const qc = useQueryClient();
  const badges = useQuery({ queryKey: ['learning', 'badges'], queryFn: gamificationApi.badges, staleTime: 60_000 });
  const [shared, setShared] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const awarded = (badges.data ?? []).filter((badge) => badge.awarded);
  if (!awarded.length) return null;

  const share = async (code: string) => {
    if (busy) return;
    setBusy(code);
    try {
      await communityApi.share(code);
      setShared((current) => new Set(current).add(code));
      haptics.success();
      void qc.invalidateQueries({ queryKey: ['community', 'feed'] });
      void qc.invalidateQueries({ queryKey: ['community', 'profile-list'] });
    } catch (error) {
      haptics.error();
      Alert.alert('Chưa chia sẻ được', safeErrorMessage(error, 'Vui lòng thử lại sau.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View className="mt-6">
      <Text weight="black" className="text-xl">Chia sẻ thành tích</Text>
      <Text className="mb-3 mt-0.5 text-sm text-muted">Đưa huy hiệu bạn đã đạt lên bảng tin để mọi người cùng chúc mừng.</Text>
      {awarded.map((badge) => {
        const card = describeShare({ code: badge.code, value: badge.progress?.target ?? null });
        const done = shared.has(badge.code);
        return (
          <View
            key={badge.code}
            className="mb-3 flex-row items-center rounded-3xl p-4"
            style={{ borderWidth: 2, borderBottomWidth: 4, borderColor: colors.line, borderBottomColor: colors.edge, backgroundColor: colors.surface }}>
            <CommunityIcon name={card.icon} size={36} />
            <View className="ml-3 mr-2 flex-1">
              <Text weight="bold" className="text-[15px]" numberOfLines={2}>{badge.name}</Text>
              <Text className="mt-0.5 text-xs text-muted" numberOfLines={2}>{badge.description}</Text>
            </View>
            <Pressable
              disabled={done || busy !== null}
              onPress={() => void share(badge.code)}
              accessibilityRole="button"
              accessibilityState={{ disabled: done || busy !== null, busy: busy === badge.code }}
              accessibilityLabel={done ? `Đã chia sẻ ${badge.name}` : `Chia sẻ ${badge.name} lên bảng tin`}
              className="min-h-11 flex-row items-center gap-1.5 rounded-2xl px-3 active:opacity-70"
              style={{ borderWidth: 2, borderBottomWidth: 3, borderColor: done ? colors.success : colors.accent, borderBottomColor: done ? colors.success : colors.accentShade, backgroundColor: done ? colors.successSoft : colors.accentSoft, opacity: busy !== null && busy !== badge.code ? 0.5 : 1 }}>
              {done ? <Check size={16} color={colors.success} strokeWidth={3} /> : <Megaphone size={16} color={colors.accentDeep} />}
              <Text weight="extrabold" className="text-[13px]" style={{ color: done ? colors.success : colors.accentDeep }}>{done ? 'Đã chia sẻ' : busy === badge.code ? 'Đang chia sẻ…' : 'Chia sẻ lên bảng tin'}</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

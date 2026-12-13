import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Coins, Crown, KeyRound, UserCheck, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Text } from '@/src/components/ui/text';
import { accessApi } from '@/src/features/billing/api';
import { teacherCreditsText } from '@/src/features/billing/premium';
import { ActivateKeySheet } from '@/src/features/billing/activate-key-sheet';
import { keyActivationAllowed } from '@/src/features/billing/products';
import { colors } from '@/src/theme';

import { pointsLine, pointsValue, premiumLine, premiumStatus } from '../wallet-summary';

/**
 * The learner's Points balance (what AI grading costs) and Premium, as two tiles whose numbers lead, then the teacher
 * gradings left and a way to redeem a key. Same queries as the grading screens, so a grade or an activation anywhere
 * refreshes it.
 */
export function ProfileWalletCard() {
  const client = useQueryClient();
  const [activating, setActivating] = useState(false);
  const wallet = useQuery({ queryKey: ['access', 'wallet'], queryFn: ({ signal }) => accessApi.wallet(signal), staleTime: 60_000, retry: 1 });
  const subscription = useQuery({ queryKey: ['access', 'subscription'], queryFn: ({ signal }) => accessApi.subscription(signal), staleTime: 60_000, retry: 1 });
  const loading = wallet.isPending || subscription.isPending;
  const readSubscription = subscription.isError ? undefined : subscription.data;
  const premium = premiumStatus(readSubscription);
  const active = premium.kind === 'active';

  return (
    <View className="gap-3 rounded-3xl bg-surface p-4" style={{ borderWidth: 2, borderColor: colors.line }}>
      <Text weight="black" className="text-base text-ink">Ví học tập</Text>
      {loading ? (
        <View className="flex-row gap-3">
          <View className="flex-1"><Skeleton height={104} radius={20} /></View>
          <View className="flex-1"><Skeleton height={104} radius={20} /></View>
        </View>
      ) : (
        <>
          <View className="flex-row gap-3">
            <Tile
              Icon={Coins}
              tint={colors.accentWarm}
              soft={colors.warmSoft}
              value={pointsValue(wallet.data?.balance)}
              label="Point"
              spoken={`Point: ${pointsLine(wallet.data?.balance)}`}
            />
            <Tile
              Icon={Crown}
              tint={active ? colors.accentDeep : colors.muted}
              soft={active ? colors.accentSoft : colors.canvas}
              value={premium.kind === 'active' ? (premium.days === null ? 'Đang dùng' : `${premium.days} ngày`) : premium.kind === 'none' ? 'Chưa có' : '—'}
              label={active ? 'Premium còn lại' : 'Premium'}
              spoken={`Premium: ${premiumLine(readSubscription)}`}
              small={!active || premium.days === null}
            />
          </View>
          {premium.kind === 'active' ? (
            <View className="flex-row items-center gap-2 rounded-2xl px-3 py-2.5" style={{ backgroundColor: colors.successSoft }} accessible accessibilityLabel={`Premium: ${teacherCreditsText(premium.credits + premium.bonus, premium.bonus)}`}>
              <UserCheck size={18} color={colors.success} />
              <Text className="flex-1 text-sm text-ink">
                <Text weight="black" style={{ fontVariant: ['tabular-nums'] }}>{premium.credits}</Text> lượt giáo viên chấm còn lại hôm nay{premium.bonus > 0 ? ` · ${premium.bonus} lượt thưởng` : ''}
              </Text>
            </View>
          ) : null}
        </>
      )}
      {keyActivationAllowed() ? (
        <Button variant="secondary" label="Nhập mã kích hoạt" icon={<KeyRound size={16} color={colors.accentDeep} />} onPress={() => setActivating(true)} />
      ) : null}
      <ActivateKeySheet
        visible={activating}
        product={null}
        onActivated={() => { void client.invalidateQueries({ queryKey: ['access'] }); }}
        onClose={() => setActivating(false)}
      />
    </View>
  );
}

/** One figure: icon, the number large, what it counts small. `small` fits a word in place of a number. */
function Tile({ Icon, tint, soft, value, label, spoken, small }: { Icon: LucideIcon; tint: string; soft: string; value: string; label: string; spoken: string; small?: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={spoken}
      className="flex-1 gap-2 rounded-2xl p-3"
      style={{ backgroundColor: soft, borderWidth: 1.5, borderBottomWidth: 3.5, borderColor: colors.line, borderBottomColor: colors.edge }}>
      <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: colors.surface }}>
        <Icon size={18} color={tint} />
      </View>
      <View>
        <Text weight="black" numberOfLines={1} adjustsFontSizeToFit className={small ? 'text-lg text-ink' : 'text-2xl text-ink'} style={{ fontVariant: ['tabular-nums'] }}>{value}</Text>
        <Text weight="bold" numberOfLines={1} className="text-xs text-muted">{label}</Text>
      </View>
    </View>
  );
}

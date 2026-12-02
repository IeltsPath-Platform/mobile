import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Coins, Crown, KeyRound } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { accessApi } from '@/src/features/practice/api/access';
import { ActivateKeySheet } from '@/src/features/practice/grading/grading-sheets';
import { keyActivationAllowed } from '@/src/features/practice/grading/products';
import { colors } from '@/src/theme';

import { pointsLine, premiumLine } from '../wallet-summary';

/**
 * The learner's Points balance (what AI grading costs) and Premium, with a way to redeem a key. Same queries as the
 * grading screens, so a grade or an activation anywhere refreshes it.
 */
export function ProfileWalletCard() {
  const client = useQueryClient();
  const [activating, setActivating] = useState(false);
  const wallet = useQuery({ queryKey: ['access', 'wallet'], queryFn: ({ signal }) => accessApi.wallet(signal), staleTime: 60_000, retry: 1 });
  const subscription = useQuery({ queryKey: ['access', 'subscription'], queryFn: ({ signal }) => accessApi.subscription(signal), staleTime: 60_000, retry: 1 });
  const loading = wallet.isPending || subscription.isPending;

  return (
    <View className="gap-3 rounded-3xl bg-surface p-4" style={{ borderWidth: 2, borderColor: colors.line }}>
      {loading ? <ActivityIndicator accessibilityLabel="Đang tải point và Premium" color={colors.accent} /> : (
        <>
          <Line icon={<Coins size={18} color={colors.accentWarm} />} label="Point" value={pointsLine(wallet.data?.balance)} />
          <Line icon={<Crown size={18} color={colors.accentDeep} />} label="Premium" value={premiumLine(subscription.isError ? undefined : subscription.data)} />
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

function Line({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View className="flex-row items-center gap-3" accessible accessibilityLabel={`${label}: ${value}`}>
      {icon}
      <Text weight="bold" className="text-[15px] text-ink">{label}</Text>
      <Text weight="extrabold" className="flex-1 text-right text-[15px] text-ink">{value}</Text>
    </View>
  );
}

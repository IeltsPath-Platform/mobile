import { useMutation } from '@tanstack/react-query';
import { Check } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { FormAlert } from '@/src/components/ui/form-alert';
import { Sheet } from '@/src/components/ui/sheet';
import { Text } from '@/src/components/ui/text';
import { CODE_KEYBOARD } from '@/src/lib/code-keyboard';
import { createRequestId } from '@/src/lib/request-id';
import { colors } from '@/src/theme';

import { accessApi, activationErrorMessage, type ActivationResult } from './api';
import type { ActivationProduct } from './products';

/** Enter an activation key: points or Premium days are added to the account at once. */
export function ActivateKeySheet({ visible, product, onActivated, onClose }: { visible: boolean; product: ActivationProduct | null; onActivated: (result: ActivationResult) => void; onClose: () => void }) {
  const [key, setKey] = useState('');
  // One idempotency key per typed key: a retry after a lost answer replays the same activation, while a corrected key is
  // a new request (the server refuses an idempotency key that already redeemed a different key).
  const request = useRef<{ key: string; id: string } | null>(null);
  const activate = useMutation({
    mutationFn: () => {
      if (request.current?.key !== key) request.current = { key, id: createRequestId() };
      return accessApi.activateKey(key, request.current.id);
    },
    onSuccess: (result) => { request.current = null; setKey(''); onActivated(result); },
  });
  const result = activate.data;
  return (
    <Sheet
      visible={visible}
      onClose={() => { activate.reset(); onClose(); }}
      dismissable={!activate.isPending}
      title="Kích hoạt mã Key"
      subtitle={product ? `${product.name}${product.type === 'POINTS' ? ` · ${product.points} point` : ` · ${product.premiumDays} ngày Premium`}` : undefined}
      footer={result ? <Button label="Xong" onPress={() => { activate.reset(); onClose(); }} /> : <Button label="Kích hoạt" loading={activate.isPending} disabled={!key.trim()} onPress={() => activate.mutate()} />}>
      {result ? (
        <View className="items-center gap-2 py-2">
          <Check size={36} color={colors.success} />
          <Text weight="extrabold" className="text-center text-base text-ink">Kích hoạt thành công</Text>
          <Text className="text-center text-sm text-muted">
            {result.productType === 'POINTS' ? `Đã cộng ${result.pointsGranted} point${result.newBalance !== null ? ` · số dư ${result.newBalance} point` : ''}.` : `Đã thêm ${result.premiumDaysGranted} ngày Premium và ${result.humanGradingCreditsGranted} lượt giáo viên chấm mỗi ngày.`}
          </Text>
        </View>
      ) : (
        <>
          <TextInput
            value={key}
            onChangeText={setKey}
            autoCapitalize="characters"
            autoCorrect={false}
            keyboardType={CODE_KEYBOARD}
            placeholder="IP-XXXX-XXXX-XXXX"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Mã Activation Key"
            className="min-h-14 rounded-2xl px-4 text-base text-ink"
            style={{ borderWidth: 2, borderColor: colors.line, letterSpacing: 1 }}
            onSubmitEditing={() => key.trim() && activate.mutate()}
          />
          <Text className="mt-2 text-xs leading-4 text-muted">Nhập đầy đủ mã, bắt đầu bằng IP-. Ứng dụng không thu tiền ở đây.</Text>
          {activate.isError ? <View className="mt-3"><FormAlert message={activationErrorMessage(activate.error)} /></View> : null}
        </>
      )}
    </Sheet>
  );
}

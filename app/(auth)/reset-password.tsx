import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { type TextInputInstance } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { FormAlert } from '@/src/components/ui/form-alert';
import { TextField } from '@/src/components/ui/text-field';
import { authApi } from '@/src/features/auth/api';
import { AuthLink } from '@/src/features/auth/components/auth-link';
import { AuthScreen } from '@/src/features/auth/components/auth-screen';
import { applyApiError } from '@/src/features/auth/form-errors';
import { ApiError } from '@/src/lib/api-client';
import { CODE_KEYBOARD } from '@/src/lib/code-keyboard';
import { resetPasswordSchema, type ResetPasswordInput } from '@/src/features/auth/schemas';

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ token?: string; email?: string }>();
  const [formError, setFormError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: params.token ?? '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async ({ token, newPassword }) => {
    setFormError(null);
    try {
      const response = await authApi.resetPassword({ token: token.trim(), newPassword });
      setDoneMessage(response.message);
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.status === 404
          ? 'Mã đặt lại không đúng hoặc đã hết hạn. Hãy yêu cầu mã mới.'
          : applyApiError(error, setError, ['token', 'newPassword']),
      );
    }
  });

  return (
    <AuthScreen
      title="Đặt lại mật khẩu"
      description="Nhập mã và mật khẩu mới."
      footer={<AuthLink label="Quay lại đăng nhập" href="/login" />}>
      {formError ? <FormAlert message={formError} /> : null}
      {doneMessage ? <FormAlert tone="success" message={doneMessage} /> : null}

      <Controller
        control={control}
        name="token"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Mã đặt lại"
            keyboardType={CODE_KEYBOARD}
            placeholder="Dán mã trong email"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.token?.message}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        )}
      />

      <Controller
        control={control}
        name="newPassword"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            ref={passwordRef}
            label="Mật khẩu mới"
            placeholder="Tối thiểu 8 ký tự"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.newPassword?.message}
            secureToggle
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
        )}
      />

      <Controller
        control={control}
        name="confirmPassword"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            ref={confirmRef}
            label="Nhập lại mật khẩu mới"
            placeholder="Nhập lại mật khẩu"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.confirmPassword?.message}
            secureToggle
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />

      {doneMessage ? (
        <Button label="Đăng nhập với mật khẩu mới" onPress={() => router.replace('/login')} />
      ) : (
        <>
          <Button label="Đặt lại mật khẩu" loadingLabel="Đang cập nhật…" loading={isSubmitting} onPress={() => void onSubmit()} />
          <Button
            variant="ghost"
            label="Yêu cầu mã mới"
            onPress={() => router.replace({ pathname: '/forgot-password', params: params.email ? { email: params.email } : {} } as never)}
          />
        </>
      )}
    </AuthScreen>
  );
}

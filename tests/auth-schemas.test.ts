import { describe, expect, it } from 'vitest';

import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/src/features/auth/schemas';
import { newPasswordError, weakPasswordMessage } from '@/src/lib/password-rules';

/** The message zod gives each field, as the form shows them under the inputs. */
function fieldErrors(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]));
}

const validRegistration = {
  fullName: 'Nguyễn Văn A',
  email: 'learner@example.test',
  phoneNumber: '',
  password: 'correct-horse',
  confirmPassword: 'correct-horse',
};

describe('sign-in form', () => {
  it('asks for both fields when they are empty', () => {
    expect(fieldErrors(loginSchema.safeParse({ email: '  ', password: '' }))).toEqual({
      email: 'Email không được để trống',
      password: 'Mật khẩu không được để trống',
    });
  });

  it('rejects a malformed email and trims the spaces around a good one', () => {
    expect(fieldErrors(loginSchema.safeParse({ email: 'learner@', password: 'x' })).email).toBe('Email không đúng định dạng');
    expect(loginSchema.parse({ email: '  learner@example.test ', password: 'x' }).email).toBe('learner@example.test');
  });

  it('accepts a short password, so accounts made under older rules can still sign in', () => {
    expect(loginSchema.safeParse({ email: 'learner@example.test', password: 'abc' }).success).toBe(true);
  });
});

describe('registration form', () => {
  it('accepts a complete registration without a phone number', () => {
    expect(registerSchema.safeParse(validRegistration).success).toBe(true);
  });

  it('checks the name, the phone number and that the password is typed twice the same', () => {
    expect(fieldErrors(registerSchema.safeParse({
      ...validRegistration,
      fullName: ' ',
      phoneNumber: '12ab',
      confirmPassword: 'correct-horsE',
    }))).toEqual({
      fullName: 'Họ tên không được để trống',
      phoneNumber: 'Số điện thoại không hợp lệ',
      confirmPassword: 'Mật khẩu nhập lại không khớp',
    });
  });

  it('accepts phone numbers of 9 to 15 digits, with or without a plus sign', () => {
    for (const phoneNumber of ['091234567', '+84912345678', '123456789012345']) {
      expect(registerSchema.safeParse({ ...validRegistration, phoneNumber }).success).toBe(true);
    }
    for (const phoneNumber of ['12345678', '1234567890123456', '+84 912 345 678']) {
      expect(registerSchema.safeParse({ ...validRegistration, phoneNumber }).success).toBe(false);
    }
  });

  it('applies the new-password rules to the password', () => {
    expect(fieldErrors(registerSchema.safeParse({ ...validRegistration, password: 'short', confirmPassword: 'short' })).password)
      .toBe('Mật khẩu phải có ít nhất 8 ký tự.');
  });
});

describe('forgotten and reset password forms', () => {
  it('needs a valid email to send the reset code', () => {
    expect(fieldErrors(forgotPasswordSchema.safeParse({ email: 'not-an-email' })).email).toBe('Email không đúng định dạng');
  });

  it('needs the code, a strong new password and the same password twice', () => {
    expect(fieldErrors(resetPasswordSchema.safeParse({ token: ' ', newPassword: 'correct-horse', confirmPassword: 'other-horse' })))
      .toEqual({ token: 'Mã token không được để trống', confirmPassword: 'Mật khẩu nhập lại không khớp' });
    expect(resetPasswordSchema.safeParse({ token: 'abc', newPassword: 'correct-horse', confirmPassword: 'correct-horse' }).success)
      .toBe(true);
  });
});

describe('new password rules', () => {
  it('needs at least 8 characters', () => {
    expect(newPasswordError('1234567')).toBe('Mật khẩu phải có ít nhất 8 ký tự.');
    expect(newPasswordError('12345678')).toBeNull();
  });

  it('counts the 72-character limit in UTF-8 bytes, as the server does', () => {
    expect(newPasswordError('a'.repeat(72))).toBeNull();
    expect(newPasswordError('a'.repeat(73))).toContain('Mật khẩu quá dài');
    // "ệ" takes three bytes: 24 of them fill the 72 bytes, 25 go past it although they are only 25 characters.
    expect(newPasswordError('ệ'.repeat(24))).toBeNull();
    expect(newPasswordError('ệ'.repeat(25))).toContain('Mật khẩu quá dài');
  });

  it('explains each reason of a WEAK_PASSWORD refusal and ignores reasons it does not know', () => {
    expect(weakPasswordMessage('TOO_COMMON, CONTAINS_ACCOUNT_INFO')).toBe(
      'Mật khẩu này quá phổ biến, hãy chọn mật khẩu khác. Mật khẩu không được chứa email, họ tên hoặc số điện thoại của bạn.',
    );
    expect(weakPasswordMessage('SOMETHING_NEW')).toBeNull();
    expect(weakPasswordMessage(undefined)).toBeNull();
  });
});

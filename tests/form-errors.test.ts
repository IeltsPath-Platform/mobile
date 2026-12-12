import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/env', () => ({ API_BASE_URL: 'https://api.test', API_CONFIGURATION_ERROR: null, REQUEST_TIMEOUT_MS: 100 }));
vi.mock('../src/lib/token-storage', () => ({ tokenStorage: { load: async () => null, save: async () => {}, clear: async () => {} } }));

import { applyApiError } from '@/src/features/auth/form-errors';
import { ApiError } from '@/src/lib/api-client';

type Form = { email: string; password: string };

describe('server errors on a form', () => {
  it('puts each field error under its own input and shows a short summary', () => {
    const setError = vi.fn();
    const error = new ApiError(400, 'Validation failed', { email: 'Email đã được sử dụng', unknownField: 'ignored' });

    expect(applyApiError<Form>(error, setError, ['email', 'password'])).toBe('Vui lòng kiểm tra lại thông tin.');
    expect(setError).toHaveBeenCalledExactlyOnceWith('email', { type: 'server', message: 'Email đã được sử dụng' });
  });

  it('shows the server message when no field of the form is named', () => {
    const setError = vi.fn();
    const error = new ApiError(401, 'Email hoặc mật khẩu không đúng', { otp: 'Sai mã' });

    expect(applyApiError<Form>(error, setError, ['email', 'password'])).toBe('Email hoặc mật khẩu không đúng');
    expect(setError).not.toHaveBeenCalled();
  });

  it('never shows a technical message from an error that did not come from the server', () => {
    const setError = vi.fn();

    expect(applyApiError<Form>(new TypeError('Network request failed'), setError, ['email'])).not.toContain('Network');
    expect(setError).not.toHaveBeenCalled();
  });
});

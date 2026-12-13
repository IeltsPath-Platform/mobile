import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import { ApiError } from '@/src/lib/api-client';
import { safeErrorMessage } from '@/src/lib/error-message';

/**
 * Pushes backend field errors (ErrorResponse.details) into the form and
 * returns the message to show in the form-level alert.
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string {
  if (!(error instanceof ApiError)) return safeErrorMessage(error);

  // A weak-password refusal carries details={reasons}, which names no field; its message (built from the reasons)
  // belongs under the password input, where the learner is looking.
  if (error.code === 'WEAK_PASSWORD') {
    const passwordField = (fields as readonly string[]).find((field) => field === 'password' || field === 'newPassword');
    if (passwordField) {
      setError(passwordField as Path<T>, { type: 'server', message: error.message });
      return 'Vui lòng kiểm tra lại thông tin.';
    }
  }

  let matchedField = false;
  for (const [field, message] of Object.entries(error.details)) {
    if ((fields as readonly string[]).includes(field)) {
      setError(field as Path<T>, { type: 'server', message });
      matchedField = true;
    }
  }
  return matchedField ? 'Vui lòng kiểm tra lại thông tin.' : error.message;
}

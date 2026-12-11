import { Platform, type KeyboardTypeOptions } from 'react-native';

/**
 * For fields that take letters exactly as typed (codes, English words). A Vietnamese Telex or VNI keyboard would otherwise
 * turn "DD" into "Đ" or "AA" into "Â", so a correctly typed code is sent wrong.
 */
export const CODE_KEYBOARD: KeyboardTypeOptions = Platform.OS === 'ios' ? 'ascii-capable' : 'visible-password';

/** Emails need the same protection on Android: an email keyboard still applies Telex, so "examiner@" is typed as "ẽaminer@". */
export const EMAIL_KEYBOARD: KeyboardTypeOptions = Platform.OS === 'ios' ? 'email-address' : CODE_KEYBOARD;

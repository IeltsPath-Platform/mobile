import { Platform, type KeyboardTypeOptions } from 'react-native';

/**
 * For fields that take letters exactly as typed (codes, English words). A Vietnamese Telex or VNI keyboard would otherwise
 * turn "DD" into "Đ" or "AA" into "Â", so a correctly typed code is sent wrong.
 */
export const CODE_KEYBOARD: KeyboardTypeOptions = Platform.OS === 'ios' ? 'ascii-capable' : 'visible-password';

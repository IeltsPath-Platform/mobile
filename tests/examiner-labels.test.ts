import { describe, expect, it } from 'vitest';

import { initials } from '@/src/features/practice/model/examiner-labels';

describe('examiner initials', () => {
  it('takes the first letter of the last two words', () => {
    expect(initials('Mr Minh Quân')).toBe('MQ');
    expect(initials('Lan')).toBe('L');
  });

  it('leaves out a note in brackets and marks', () => {
    expect(initials('Cô Hương (Giám khảo)')).toBe('CH');
    expect(initials('"Đức" Anh.')).toBe('ĐA');
  });

  it('falls back to a question mark', () => {
    expect(initials('  ')).toBe('?');
    expect(initials('(Giám khảo)')).toBe('?');
  });
});

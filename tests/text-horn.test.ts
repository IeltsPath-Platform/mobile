import { describe, expect, it } from 'vitest';

import { padTrailingHorn } from '@/src/components/ui/text-horn';

describe('padTrailingHorn', () => {
  it('pads strings ending in a horned letter', () => {
    expect(padTrailingHorn('Tổng từ')).toBe('Tổng từ ');
    expect(padTrailingHorn('Xoá khỏi sổ từ')).toBe('Xoá khỏi sổ từ ');
    expect(padTrailingHorn('mới mở')).toBe('mới mở ');
  });

  it('leaves other strings and non-strings alone', () => {
    expect(padTrailingHorn('Đã thuộc')).toBe('Đã thuộc');
    expect(padTrailingHorn('ÔN TỪ NÀY')).toBe('ÔN TỪ NÀY');
    expect(padTrailingHorn(5)).toBe(5);
    expect(padTrailingHorn(null)).toBe(null);
  });

  it('pads the last string child of an array', () => {
    expect(padTrailingHorn(['Còn ', 3, ' từ'])).toEqual(['Còn ', 3, ' từ ']);
    expect(padTrailingHorn(['a', 3])).toEqual(['a', 3]);
  });
});

import { describe, expect, it } from 'vitest';

import { textClassName } from '@/src/components/ui/text-class';

describe('textClassName', () => {
  it('defaults to the ink colour', () => {
    expect(textClassName()).toBe('text-ink');
    expect(textClassName('mt-2 text-sm text-center')).toBe('text-ink mt-2 text-sm text-center');
    expect(textClassName('text-[15px] leading-6 text-2xl')).toBe('text-ink text-[15px] leading-6 text-2xl');
  });

  it('leaves out ink when a colour is given, so it cannot override it', () => {
    expect(textClassName('text-sm text-danger')).toBe('text-sm text-danger');
    expect(textClassName('text-xs text-accent-deep')).toBe('text-xs text-accent-deep');
    expect(textClassName('text-accent')).toBe('text-accent');
    expect(textClassName('text-[13px] text-muted')).toBe('text-[13px] text-muted');
  });
});

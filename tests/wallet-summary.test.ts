import { describe, expect, it } from 'vitest';

import type { Subscription } from '@/src/features/billing/api';
import { pointsLine, pointsValue, premiumLine, premiumStatus } from '@/src/features/profile/wallet-summary';

const NOW = Date.parse('2026-12-02T12:00:00Z');
const plan = (over: Partial<Subscription> = {}): Subscription => ({
  id: 's', userId: 'u', planId: 'p', planCode: 'PREMIUM_30D', planName: 'Premium 30 ngày', status: 'ACTIVE',
  startsAt: '2026-11-30T00:00:00Z', endsAt: '2026-12-12T12:00:00Z', humanGradingCreditsTotal: 4, humanGradingCreditsUsed: 1,
  remainingCredits: 3, createdAt: '2026-11-30T00:00:00Z', updatedAt: '2026-11-30T00:00:00Z', ...over,
});

describe('profile wallet', () => {
  it('shows the balance with a thousands separator, or a dash while unread', () => {
    expect(pointsValue(1000)).toBe('1.000');
    expect(pointsValue(997)).toBe('997');
    expect(pointsLine(1000)).toBe('1.000 point');
    expect(pointsValue(null)).toBe('—');
  });

  it('counts the days left of an active Premium, rounding the last hours up to one day', () => {
    expect(premiumStatus(plan(), NOW)).toEqual({ kind: 'active', days: 10, credits: 3, bonus: 0 });
    expect(premiumStatus(plan({ endsAt: '2026-12-02T13:00:00Z' }), NOW)).toEqual({ kind: 'active', days: 1, credits: 3, bonus: 0 });
    expect(premiumStatus(plan({ endsAt: null }), NOW)).toEqual({ kind: 'active', days: null, credits: 3, bonus: 0 });
    expect(premiumLine(plan(), NOW)).toBe('Còn 10 ngày · hôm nay còn 3 lượt giáo viên chấm');
  });

  it('counts today\'s credits apart from the bonus credits', () => {
    expect(premiumStatus(plan({ remainingCredits: 6, humanGradingBonusCredits: 2 }), NOW)).toEqual({ kind: 'active', days: 10, credits: 4, bonus: 2 });
    expect(premiumLine(plan({ remainingCredits: 6, humanGradingBonusCredits: 2 }), NOW)).toBe('Còn 10 ngày · hôm nay còn 4 lượt giáo viên chấm · 2 lượt thưởng');
    expect(premiumStatus(plan({ remainingCredits: 2, humanGradingBonusCredits: 2 }), NOW)).toEqual({ kind: 'active', days: 10, credits: 0, bonus: 2 });
  });

  it('tells no Premium from an expired or cancelled one and from one that could not be read', () => {
    expect(premiumStatus(null, NOW)).toEqual({ kind: 'none' });
    expect(premiumStatus(plan({ endsAt: '2026-12-01T00:00:00Z' }), NOW)).toEqual({ kind: 'none' });
    expect(premiumStatus(plan({ status: 'CANCELLED' }), NOW)).toEqual({ kind: 'none' });
    expect(premiumStatus(undefined, NOW)).toEqual({ kind: 'unknown' });
    expect(premiumLine(undefined, NOW)).toBe('Chưa tải được');
  });
});

describe('teacherCreditsText', () => {
  it('names the bonus credits only when there are some, and never counts below zero', async () => {
    const { teacherCreditsText } = await import('@/src/features/billing/premium');
    expect(teacherCreditsText(3)).toBe('hôm nay còn 3 lượt giáo viên chấm');
    expect(teacherCreditsText(6, 2)).toBe('hôm nay còn 4 lượt giáo viên chấm · 2 lượt thưởng');
    expect(teacherCreditsText(2, 5)).toBe('hôm nay còn 0 lượt giáo viên chấm · 2 lượt thưởng');
  });
});

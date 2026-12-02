import { describe, expect, it } from 'vitest';

import type { Subscription } from '@/src/features/practice/api/access';
import { pointsLine, premiumLine } from '@/src/features/profile/wallet-summary';

const NOW = Date.parse('2026-12-02T12:00:00Z');
const plan = (over: Partial<Subscription> = {}): Subscription => ({
  id: 's', userId: 'u', planId: 'p', planCode: 'PREMIUM_30D', planName: 'Premium 30 ngày', status: 'ACTIVE',
  startsAt: '2026-11-30T00:00:00Z', endsAt: '2026-12-12T12:00:00Z', humanGradingCreditsTotal: 4, humanGradingCreditsUsed: 1,
  remainingCredits: 3, createdAt: '2026-11-30T00:00:00Z', updatedAt: '2026-11-30T00:00:00Z', ...over,
});

describe('profile wallet lines', () => {
  it('shows the balance, or a dash while unread', () => {
    expect(pointsLine(997)).toBe('997 point');
    expect(pointsLine(null)).toBe('—');
  });

  it('shows days left and teacher credits of an active Premium', () => {
    expect(premiumLine(plan(), NOW)).toBe('Còn 10 ngày · 3 lượt giáo viên chấm');
    // The last hours still count as one day.
    expect(premiumLine(plan({ endsAt: '2026-12-02T13:00:00Z' }), NOW)).toBe('Còn 1 ngày · 3 lượt giáo viên chấm');
    expect(premiumLine(plan({ endsAt: null }), NOW)).toBe('Đang dùng · 3 lượt giáo viên chấm');
  });

  it('tells no Premium from an expired one or one that could not be read', () => {
    expect(premiumLine(null, NOW)).toBe('Chưa có Premium');
    expect(premiumLine(plan({ endsAt: '2026-12-01T00:00:00Z' }), NOW)).toBe('Chưa có Premium');
    expect(premiumLine(plan({ status: 'CANCELLED' }), NOW)).toBe('Chưa có Premium');
    expect(premiumLine(undefined, NOW)).toBe('Chưa tải được');
  });
});

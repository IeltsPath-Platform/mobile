import { describe, expect, it, vi } from 'vitest';
vi.mock('@/src/lib/api-client', () => ({ apiRequest: vi.fn(), ApiError: class ApiError extends Error { status = 503; } }));
import { notificationHasNext, type CommunityPost } from '../src/features/community/api';
import { reactorsLine, timeAgo } from '../src/features/community/format';
import { applyPostReaction } from '../src/features/community/post-cache';
import { describeShare, shareMessage } from '../src/features/community/share-cards';

const BADGE_CODES = ['STREAK_7', 'STREAK_30', 'STREAK_100', 'KP_MAINTAIN_10', 'KP_MAINTAIN_50', 'LEVEL_10', 'QUESTS_30', 'FIRST_TOPIC_TEST', 'COURSE_PASSED'];
const card = (myReaction: string | null, counts: Record<string, number>): CommunityPost => ({
  id: 'p1', authorId: 'u1', kind: 'TEMPLATE', title: null, body: '', createdAt: '2026-12-01T00:00:00Z',
  reactionCounts: { HEART: 0, CONGRATS: 0, CHEER: 0, FIRE: 0, ...counts }, myReaction, followingAuthor: false,
});

describe('community mobile contracts', () => {
  it('infers notification continuation only from the returned array length', () => {
    expect(notificationHasNext(Array.from({ length: 20 }, () => ({})), 20)).toBe(true);
    expect(notificationHasNext(Array.from({ length: 19 }, () => ({})), 20)).toBe(false);
  });

  it('writes a Vietnamese sentence and picture for every badge code', () => {
    for (const code of BADGE_CODES) {
      const view = describeShare({ code, value: null });
      expect(view.sentence).toMatch(/^Đã /);
      expect(view.icon).not.toBe('trophy');
    }
  });

  it('puts the server count in the sentence and the big number', () => {
    expect(describeShare({ code: 'STREAK_30', value: 30 })).toEqual({ icon: 'flame', sentence: 'Đã đạt chuỗi 30 ngày học liên tiếp!', bigNumber: '30' });
    expect(describeShare({ code: 'QUESTS_30', value: 30 }).sentence).toBe('Đã hoàn thành 30 nhiệm vụ hằng ngày!');
    expect(describeShare({ code: 'FIRST_TOPIC_TEST', value: null }).bigNumber).toBeNull();
  });

  it('falls back for an unknown or missing share', () => {
    expect(describeShare({ code: 'BAND_UP', value: 7 }).sentence).toBe('Đạt thành tích mới!');
    expect(describeShare(null)).toMatchObject({ sentence: 'Đạt thành tích mới!', bigNumber: null });
  });

  it('words the shared message in the first person', () => {
    expect(shareMessage('Đã đạt chuỗi 30 ngày học liên tiếp!')).toBe('Mình đã đạt chuỗi 30 ngày học liên tiếp! Cùng học IELTS với mình trên IELTSPath nhé!');
    expect(shareMessage('Đạt thành tích mới!')).toContain('Mình đạt thành tích mới!');
  });

  it('adds, switches and removes the viewer reaction while keeping all four counts', () => {
    expect(applyPostReaction(card(null, {}), 'HEART')).toMatchObject({ myReaction: 'HEART', reactionCounts: { HEART: 1, CONGRATS: 0, CHEER: 0, FIRE: 0 } });
    expect(applyPostReaction(card('HEART', { HEART: 2 }), 'FIRE')).toMatchObject({ myReaction: 'FIRE', reactionCounts: { HEART: 1, FIRE: 1 } });
    expect(applyPostReaction(card('CHEER', { CHEER: 1 }), 'CHEER')).toMatchObject({ myReaction: null, reactionCounts: { CHEER: 0, HEART: 0 } });
  });

  it('names the first reactor and hints at the rest', () => {
    const an = { id: 'a', displayName: 'An' };
    expect(reactorsLine([an], 1)).toBe('An đã thích');
    expect(reactorsLine([an, { id: 'b', displayName: 'Bình' }], 5)).toBe('An và nhiều người khác đã thích');
    expect(reactorsLine([], 3)).toBeNull();
    expect(reactorsLine(undefined, 0)).toBeNull();
  });

  it('shows hours as "tiếng"', () => {
    expect(timeAgo(new Date(Date.now() - 22 * 3600_000).toISOString())).toBe('22 tiếng');
  });
});

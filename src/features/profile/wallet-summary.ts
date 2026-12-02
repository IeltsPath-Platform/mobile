import type { Subscription } from '@/src/features/practice/api/access';
import { isActivePremium } from '@/src/features/practice/model/premium';

const DAY_MS = 86_400_000;

/**
 * The Premium line of the profile: days left and teacher-grading credits while active. `subscription` is null for a
 * learner without one and undefined while it could not be read.
 */
export function premiumLine(subscription: Subscription | null | undefined, now = Date.now()): string {
  if (subscription === undefined) return 'Chưa tải được';
  if (!isActivePremium(subscription, now)) return 'Chưa có Premium';
  const credits = `${subscription!.remainingCredits} lượt giáo viên chấm`;
  if (subscription!.endsAt === null) return `Đang dùng · ${credits}`;
  // Counted up so the last hours still read "1 ngày", never "0 ngày".
  const days = Math.max(1, Math.ceil((Date.parse(subscription!.endsAt) - now) / DAY_MS));
  return `Còn ${days} ngày · ${credits}`;
}

/** The balance as shown, with a thousands separator; a dash while it could not be read. */
export function pointsLine(balance: number | null | undefined): string {
  return balance == null ? '—' : `${balance.toLocaleString('vi-VN')} point`;
}

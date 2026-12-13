import type { Subscription } from '@/src/features/billing/api';
import { isActivePremium, teacherCredits, teacherCreditsText } from '@/src/features/billing/premium';

const DAY_MS = 86_400_000;

/**
 * Premium as the profile card shows it. `subscription` is null for a learner without one and undefined while it could
 * not be read; `days` is null for a plan with no end date.
 */
export type PremiumStatus =
  | { kind: 'unknown' }
  | { kind: 'none' }
  | { kind: 'active'; days: number | null; credits: number; bonus: number };

export function premiumStatus(subscription: Subscription | null | undefined, now = Date.now()): PremiumStatus {
  if (subscription === undefined) return { kind: 'unknown' };
  if (!isActivePremium(subscription, now)) return { kind: 'none' };
  const active = subscription!;
  // Counted up so the last hours still read "1 ngày", never "0 ngày".
  const days = active.endsAt === null ? null : Math.max(1, Math.ceil((Date.parse(active.endsAt) - now) / DAY_MS));
  const split = teacherCredits(active.remainingCredits, active.humanGradingBonusCredits);
  return { kind: 'active', days, credits: split.today, bonus: split.bonus };
}

/** The Premium status in one sentence, for screen readers. */
export function premiumLine(subscription: Subscription | null | undefined, now = Date.now()): string {
  const status = premiumStatus(subscription, now);
  if (status.kind === 'unknown') return 'Chưa tải được';
  if (status.kind === 'none') return 'Chưa có Premium';
  const credits = teacherCreditsText(status.credits + status.bonus, status.bonus);
  return status.days === null ? `Đang dùng · ${credits}` : `Còn ${status.days} ngày · ${credits}`;
}

/** The balance with a thousands separator, e.g. "1.000"; a dash while it could not be read. */
export function pointsValue(balance: number | null | undefined): string {
  return balance == null ? '—' : balance.toLocaleString('vi-VN');
}

/** The balance as one phrase, e.g. "1.000 point". */
export function pointsLine(balance: number | null | undefined): string {
  return balance == null ? '—' : `${pointsValue(balance)} point`;
}

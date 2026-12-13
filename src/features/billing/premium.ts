import type { Subscription } from './api'

/** Whether the learner has Premium right now. False for no subscription and for one that could not be read. */
export function isActivePremium(subscription: Subscription | null | undefined, now = Date.now()): boolean {
  if (!subscription || subscription.status !== 'ACTIVE') return false
  return subscription.endsAt === null || Date.parse(subscription.endsAt) > now
}

/**
 * The teacher gradings left, split as the learner counts them: today's allowance, then the bonus credits (refunds after the
 * day they were spent, kept until Premium ends). `total` is the server's remainingCredits, which includes the bonus.
 */
export function teacherCredits(total: number, bonus = 0): { today: number; bonus: number } {
  const kept = Math.min(Math.max(0, bonus), Math.max(0, total))
  return { today: Math.max(0, total - kept), bonus: kept }
}

/** "hôm nay còn 3 lượt giáo viên chấm", with " · 2 lượt thưởng" when there are bonus credits. */
export function teacherCreditsText(total: number, bonus = 0): string {
  const split = teacherCredits(total, bonus)
  return `hôm nay còn ${split.today} lượt giáo viên chấm${split.bonus > 0 ? ` · ${split.bonus} lượt thưởng` : ''}`
}

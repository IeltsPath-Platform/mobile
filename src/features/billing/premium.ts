import type { Subscription } from './api'

/** Whether the learner has Premium right now. False for no subscription and for one that could not be read. */
export function isActivePremium(subscription: Subscription | null | undefined, now = Date.now()): boolean {
  if (!subscription || subscription.status !== 'ACTIVE') return false
  return subscription.endsAt === null || Date.parse(subscription.endsAt) > now
}

/** How many teacher gradings are left, naming the bonus credits among them (a refund after the day it was spent). */
export function teacherCreditsText(credits: number, bonus = 0): string {
  return `còn ${credits} lượt giáo viên chấm${bonus > 0 ? ` (gồm ${bonus} lượt thưởng)` : ''}`
}

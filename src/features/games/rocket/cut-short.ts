import type { RocketCurrent, RocketRound, RocketRoundResult } from '../types';

/**
 * True when the match ended while the question was still open and the player had not answered (the other player left):
 * the server reports it as wrong, but the player never ran out of time, so it does not belong in the review.
 */
export function cutShort(
  seen: Pick<RocketRound, 'deadlineAt'>,
  resolved: Pick<RocketRoundResult, 'chosenOptionId'>,
  read: Pick<RocketCurrent, 'matchFinished' | 'serverTime'>,
) {
  if (!read.matchFinished || resolved.chosenOptionId !== null) return false;
  return !seen.deadlineAt || Date.parse(read.serverTime) < Date.parse(seen.deadlineAt);
}

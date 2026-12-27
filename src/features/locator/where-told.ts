import { NEAR_MAX_ACCURACY_M, type CommuterWhere } from '@/features/routes/model/loop-tip';
import { haversine } from '@/shared/utils/geo';

import { QUIET_MS, type Fix } from './locator-rules';

/** How far the commuter moves before the page is told again. */
const WHERE_MOVE_M = 50;

/**
 * Whether the page should be told this fix, given the last one it was told
 * (null: none yet). The first fix; a move of more than WHERE_MOVE_M; and a
 * coarse fix sharpening on the spot, the vague one a phone gives before its
 * GPS has found itself, which says nothing of where the commuter is, then the
 * sharp one that does.
 */
export function shouldTell(last: CommuterWhere | null, next: CommuterWhere): boolean {
  if (!last) return true;
  if (haversine(last.at, next.at) > WHERE_MOVE_M) return true;
  return last.accuracyM > NEAR_MAX_ACCURACY_M && next.accuracyM <= NEAR_MAX_ACCURACY_M;
}

/**
 * Whether the phone gave no fix for a while before this one: locked, the page out of sight, or
 * under cover. By the fixes' own times, as a phone may first hand back an old fix it kept.
 */
export const isAfterQuiet = (last: Fix | null, next: Fix): boolean =>
  last !== null && next.time - last.time > QUIET_MS;

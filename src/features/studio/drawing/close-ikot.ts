import { haversine, type LngLat } from '@/shared/utils/geo';

/*
 * When a line may close where it began, or where a route's other way did, and when that is worth
 * offering. Pure, so tests/unit/loop-closing-test.mjs can hold it.
 */

/** A last point this near the loop's close counts as closed: a second one would only double it. */
const CLOSED_WITHIN_M = 1;

/**
 * The points a loop's line needs before it can close on its own first point:
 * fewer would be a line out and back, which goes round nothing.
 */
const OWN_LOOP_POINTS = 3;

/**
 * Why a click cannot close the line yet; null when it can. A line that
 * closes on its own first point (`ownStart`) needs OWN_LOOP_POINTS first.
 */
export function whyCannotCloseLoop(
  drawn: readonly LngLat[],
  closeAt: LngLat,
  ownStart = false,
): string | null {
  const last = drawn[drawn.length - 1];
  if (!last) return 'add a point first';
  if (ownStart && drawn.length < OWN_LOOP_POINTS) {
    const missing = OWN_LOOP_POINTS - drawn.length;
    return `add ${missing === 1 ? 'one more point' : `${missing} more points`} first`;
  }
  return haversine(last, closeAt) <= CLOSED_WITHIN_M ? 'the loop is closed' : null;
}

/** A line whose end is this share of its length, or less, from its start has come back near it. */
const BACK_NEAR_SHARE = 0.2;

/**
 * Whether a line drawn `metres` long has come back near where it began, so that closing it is
 * offered: by its own length, so that a small ikot and a large one are both offered it once
 * nearly round.
 */
export function isBackNearStart(drawn: readonly LngLat[], metres: number): boolean {
  if (drawn.length < OWN_LOOP_POINTS) return false;
  return haversine(drawn[0], drawn[drawn.length - 1]) <= metres * BACK_NEAR_SHARE;
}

/** How many more points a line needs before it can close on its own first one. */
export const pointsToClose = (count: number): number => Math.max(0, OWN_LOOP_POINTS - count);

import { isLoop, type DirectionRow } from '@/features/routes/model/routes';
import { directionRowName } from '@/features/routes/model/row-name';

import type { SignboardGroup } from './hotspot-checks';
import { directionTitle } from '../common/direction-title';

/** A route over its directions in a hotspot's lists: "Cubao to Marikina", by its first direction. */
export function groupTitle({ signboard, directions }: SignboardGroup<DirectionRow>): string {
  const [first] = directions;
  return first ? directionTitle(first) : signboard;
}

/** One of its directions, under it: "To Marikina", with its via, or an ikot's one way. */
export const directionWay = (v: DirectionRow): string =>
  isLoop(v) ? 'Goes round' : `To ${directionRowName(v)}`;

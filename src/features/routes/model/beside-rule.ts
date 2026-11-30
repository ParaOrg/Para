import type { LngLat } from '@/shared/utils/geo';

import type { Hotspot } from './hotspots';
import { placeKey } from './places';
import {
  directionEndHotspots,
  isLineMode,
  isLoop,
  servedBy,
  type Direction,
  type ServedRoute,
} from './routes';
import { drawnFromTheEnd } from './timeline';
import { besideAt, type Beside, type Side } from '../geo/beside';
import type { Ring } from '../geo/ring';

/*
 * When a road route stops at a box beside its line (beside.ts, ADR 0013): a
 * hintuan it may stop at, not of its own ends' places, on the right of
 * travel. stops-along.ts and beside-stretches.ts ask it.
 */

/** A direction's own ends in travel order: the box it leaves from and the one it goes to. */
export interface TravelEnds {
  from: Hotspot | undefined;
  to: Hotspot | undefined;
}

/** A direction's own ends in travel order, from these hotspots; none on a loop. */
export function travelEndsOf(v: Direction, hotspots: readonly Hotspot[]): TravelEnds | undefined {
  if (isLoop(v)) return undefined;
  const { fromHotspot, toHotspot } = directionEndHotspots(v);
  const find = (id: string | null) => hotspots.find((s) => s.id === id);
  return { from: find(fromHotspot), to: find(toHotspot) };
}

/**
 * Which side of the line as drawn a box must be on to be beside it: the right
 * of travel, so the left when the line was drawn from the far end. Null when
 * the beside rule does not apply: a train, the ferry or the Carousel, which
 * stop only at their own stations, and a road route whose ends are unknown.
 * A loop runs the way it was drawn.
 */
export function besideSide(
  line: readonly LngLat[],
  route: ServedRoute,
  ends: TravelEnds | undefined,
): Side | null {
  if (isLineMode(route.mode) || line.length < 2) return null;
  if (route.isLoop === true) return 1;
  if (!ends?.from || !ends.to) return null;
  return drawnFromTheEnd(line[0], ends.from, ends.to) ? -1 : 1;
}

/**
 * Where the line runs beside this box, when the box is a hintuan the route
 * may stop at beside its line: one it stops at (servedBy), and of neither of
 * the route's own ends' places, which stay the 5 m rule's alone (end-boxes.ts).
 */
export function besideOf(
  line: readonly LngLat[],
  ring: Ring,
  box: Pick<Hotspot, 'kind' | 'name' | 'informal' | 'line'>,
  route: ServedRoute,
  ends: TravelEnds | undefined,
  side: Side,
  withinM?: number,
): Beside | null {
  if (box.kind !== 'hintuan' || ring.length < 3 || !servedBy(box, route)) return null;
  const key = placeKey(box);
  if ([ends?.from, ends?.to].some((end) => end && placeKey(end) === key)) return null;
  return besideAt(line, ring, side, withinM);
}

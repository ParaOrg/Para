import type { LngLat } from '@/shared/utils/geo';

import type { TravelEnds } from './beside-source';
import { ridingOf, type Bounded } from './bound-rule';
import type { Hotspot } from './hotspots';
import { placeKey } from './places';
import { isLineMode, servedBy, type ServedRoute } from './routes';
import { besideAt, type Beside, type Side } from '../geo/beside';
import { wayPast } from '../geo/box-bound';
import { passesAlong } from '../geo/passes-along';
import type { Ring } from '../geo/ring';

/*
 * When a road route stops at a box beside its line (beside.ts, ADR 0013): a
 * hintuan it may stop at, not of its own ends' places, on the right of
 * travel. stops-along.ts asks it.
 */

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
  return ridingOf(line, route, ends).sense;
}

/**
 * Where the line runs beside this box, when the box is a hintuan the route
 * may stop at beside its line: one it stops at (servedBy), and of neither of
 * the route's own ends' places, which stay the 5 m rule's alone (end-boxes.ts).
 * A box with a bound is beside only a leg of the line going its way (ADR
 * 0021), and never one that passes it: the pass was judged already
 * (boundIndex), and on a bend its nearest point may read the other way.
 */
export function besideOf(
  line: readonly LngLat[],
  ring: Ring,
  box: Pick<Hotspot, 'kind' | 'name' | 'informal' | 'line'> & Bounded,
  route: ServedRoute,
  ends: TravelEnds | undefined,
  side: Side,
  withinM?: number,
): Beside | null {
  if (box.kind !== 'hintuan' || ring.length < 3 || !servedBy(box, route)) return null;
  const key = placeKey(box);
  if ([ends?.from, ends?.to].some((end) => end && placeKey(end) === key)) return null;
  const { bound } = box;
  if (!bound) return besideAt(line, ring, side, withinM);
  const riding = ridingOf(line, route, ends);
  const passes = passesAlong(line, ring);
  const mayStop = (metres: number) =>
    !passes.some((p) => metres >= p.from - 1 && metres <= p.to + 1) &&
    wayPast(line, { from: metres, to: metres }, bound, riding) !== 'other-way';
  return besideAt(line, ring, side, withinM, mayStop);
}

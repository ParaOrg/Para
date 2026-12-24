import type { LngLat } from '@/shared/utils/geo';

import type { TravelEnds } from './beside-source';
import type { ServedRoute } from './routes';
import { drawnFromTheEnd } from './timeline';
import { segmentAt } from '../geo/beside-measure';
import { wayPast, type Bound, type Riding, type WayPast } from '../geo/box-bound';
import { lineMetres } from '../geo/line-index';
import { passesAlong } from '../geo/passes-along';
import type { Ring } from '../geo/ring';

/*
 * When a direction stops at a box that says its bound (box-bound.ts, ADR
 * 0021): only going the box's way, but for the direction's own start and end.
 * stops-along.ts and the studio's save ask it; the public page reads the
 * links they write (skips-box.ts).
 */

/** What a box may carry: the one way of travel it serves. Without one it serves every direction. */
export interface Bounded {
  bound?: Bound | null;
}

/** How a direction rides its line: a loop as drawn; any other from its own start to its own end, unknown without both. */
export function ridingOf(
  line: readonly LngLat[],
  route: ServedRoute,
  ends: TravelEnds | undefined,
): Riding {
  if (route.isLoop === true) return { sense: 1, isLoop: true };
  if (!ends?.from || !ends.to || line.length < 2) return { sense: null, isLoop: false };
  return { sense: drawnFromTheEnd(line[0], ends.from, ends.to) ? -1 : 1, isLoop: false };
}

/** Each pass a line makes of the box, `first` being the segment it first passes it on (passIndex), and which way it goes past there. */
function passWays(
  line: readonly LngLat[],
  ring: Ring,
  bound: Bound,
  first: number,
  route: ServedRoute,
  ends: TravelEnds | undefined,
): { from: number; to: number; way: WayPast }[] {
  const along = lineMetres(line);
  const walked = passesAlong(line, ring);
  // The walk goes a metre at a time, so it can miss a corner that passIndex, which is exact, finds.
  const passes = walked.length
    ? walked
    : [{ from: along[first], to: along[first + 1] ?? along[first] }];
  const riding = ridingOf(line, route, ends);
  return passes.map(({ from, to }) => ({
    from,
    to,
    way: wayPast(line, { from, to }, bound, riding),
  }));
}

/** The pass a direction stops at, of passWays': the first going the box's way, else the first that is unclear; -1 for none. */
function stopPass(passes: readonly { way: WayPast }[]): number {
  const goesItsWay = passes.findIndex(({ way }) => way === 'its-way');
  return goesItsWay >= 0 ? goesItsWay : passes.findIndex(({ way }) => way === 'unclear');
}

/**
 * Which way a direction goes past a box of this bound its line passes, at the
 * pass it stops at (boundIndex), and the other way where it stops at none.
 */
export function wayAtBox(
  line: readonly LngLat[],
  ring: Ring,
  bound: Bound,
  first: number,
  route: ServedRoute,
  ends: TravelEnds | undefined,
): WayPast {
  const passes = passWays(line, ring, bound, first, route, ends);
  return passes[stopPass(passes)]?.way ?? 'other-way';
}

/**
 * Where a direction stops at a box its line passes, `first` being where it
 * first passes it (passIndex): `first` itself for a box with no bound, and for
 * the box the direction leaves from or goes to, a stop whichever way its line
 * runs; for any other, the first pass that goes the box's way, else the first
 * that is unclear, and -1 when every pass goes the other way.
 */
export function boundIndex(
  line: readonly LngLat[],
  ring: Ring,
  box: Bounded & { id: string },
  first: number,
  route: ServedRoute,
  ends: TravelEnds | undefined,
): number {
  const { bound } = box;
  const isOwnEnd = box.id === ends?.from?.id || box.id === ends?.to?.id;
  if (!bound || first < 0 || isOwnEnd) return first;
  const passes = passWays(line, ring, bound, first, route, ends);
  const pass = stopPass(passes);
  if (pass < 0) return -1;
  return pass === 0 ? first : segmentAt(lineMetres(line), passes[pass].from);
}

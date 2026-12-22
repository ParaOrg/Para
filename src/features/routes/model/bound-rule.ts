import type { LngLat } from '@/shared/utils/geo';

import type { TravelEnds } from './beside-source';
import type { ServedRoute } from './routes';
import { drawnFromTheEnd } from './timeline';
import { segmentAt } from '../geo/beside-measure';
import { wayPast, type Bound, type Riding } from '../geo/box-bound';
import { lineMetres } from '../geo/line-index';
import { passesAlong } from '../geo/passes-along';
import type { Ring } from '../geo/ring';

/*
 * When a direction stops at a box that says its bound (box-bound.ts, ADR
 * 0021): only going the box's way, but for the direction's own start and end.
 * stops-along.ts and the studio's save ask it; the public page reads the
 * links they write.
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

/**
 * Where a direction stops at a box its line passes, `first` being where it
 * first passes it (passIndex): `first` itself for a box with no bound; for
 * one with a bound, the first pass that goes the box's way, else the first
 * that is unclear, and -1 when every pass goes the other way. The box the
 * direction leaves from or goes to is a stop whichever way its line runs.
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
  if (!bound || first < 0) return first;
  const along = lineMetres(line);
  const walked = passesAlong(line, ring);
  // The walk goes a metre at a time, so it can miss a corner that passIndex, which is exact, finds.
  const passes = walked.length
    ? walked
    : [{ from: along[first], to: along[first + 1] ?? along[first] }];
  const riding = ridingOf(line, route, ends);
  const ways = passes.map(({ from, to }) => wayPast(line, (from + to) / 2, bound, riding));
  const isOwnEnd = box.id === ends?.from?.id || box.id === ends?.to?.id;
  const goesItsWay = ways.indexOf('its-way');
  const pass = goesItsWay >= 0 ? goesItsWay : ways.indexOf('unclear');
  if (pass < 0) return isOwnEnd ? first : -1;
  return pass === 0 ? first : segmentAt(along, passes[pass].from);
}

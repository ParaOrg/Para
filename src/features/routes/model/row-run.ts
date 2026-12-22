import type { LngLat } from '@/shared/utils/geo';

import { beside } from './beside-slot';
import { hotspotRing, type Hotspot } from './hotspots';
import { placeKey } from './places';
import { isLoop, type Direction } from './routes';
import { skipsBox } from './skips-box';
import { listedAlong } from './timeline';
import { passesAlong } from '../geo/passes-along';

/*
 * Where a ride to a row ends. A place may be passed twice with another place's
 * row between, as a station between a mall's terminal and its babaan: the
 * card lists the place twice, and each row rides to its own run of boxes,
 * never past the row between. rideCut (ride.ts) and splitAtEnds
 * (trip-timeline.ts) both read it, so the list and the ride agree.
 */

/** A dot along the ride: which box, and how far in. */
interface RunDot {
  hotspotId: string;
  metres: number;
}

/**
 * The last dot of a row's own run, of `dots`, its place's dots along the ride:
 * from the row's box on through the place's boxes reached one after another,
 * until another place's stop (`otherM`, metres along the same line) lies
 * between two of them. A row with no dot of its own ends at the place's last.
 */
export function runEnd<T extends RunDot>(
  dots: readonly T[],
  rowHotspotId: string,
  otherM: readonly number[],
): T | undefined {
  const sorted = [...dots].sort((a, b) => a.metres - b.metres);
  let last = sorted.findIndex((d) => d.hotspotId === rowHotspotId);
  if (last < 0) return sorted.at(-1);
  const isOtherBetween = (fromM: number, toM: number) => otherM.some((m) => m > fromM && m < toM);
  while (last + 1 < sorted.length) {
    if (isOtherBetween(sorted[last].metres, sorted[last + 1].metres)) break;
    last++;
  }
  return sorted[last];
}

/** The places of a direction's own ends, which no row stands for (timelineFor); a loop has none. */
export function endPlaces(v: Direction, hotspots: readonly Hotspot[]): Set<string> {
  if (isLoop(v)) return new Set();
  const ids = [v.route?.headHotspotId, v.route?.tailHotspotId];
  return new Set(hotspots.filter((s) => ids.includes(s.id)).map((s) => placeKey(s)));
}

/**
 * Where along `ride` the direction stops at places other than `place` and its
 * own ends: the middle of the first pass of each box it lists (listedAlong),
 * and each stop beside its line (beside-slot.ts).
 */
export function otherStopsM(
  v: Direction,
  ride: readonly LngLat[],
  hotspots: readonly Hotspot[],
  place: string,
): number[] {
  const skip = endPlaces(v, hotspots).add(place);
  const isOther = (s: Hotspot | undefined) => !!s && !skip.has(placeKey(s));
  const passed = hotspots
    .filter((s) => listedAlong(s, v.route) && !skipsBox(s, v) && isOther(s))
    .flatMap((s) => passesAlong(ride, hotspotRing(s)).slice(0, 1))
    .map((p) => (p.from + p.to) / 2);
  const besides = (beside()?.dots(v, ride, hotspots, null) ?? [])
    .filter((d) => isOther(hotspots.find((s) => s.id === d.hotspotId)))
    .map((d) => d.metres);
  return [...passed, ...besides];
}

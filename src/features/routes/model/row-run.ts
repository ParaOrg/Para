import { sliceLine, type LngLat } from '@/shared/utils/geo';

import { hotspotRing, type Hotspot } from './hotspots';
import { isLoop, servedBy, type Direction } from './routes';
import { passStretches } from '../geo/pass-runs';

/** A dot along the ride: which box, and how far in. */
interface RunDot {
  hotspotId: string;
  metres: number;
}

/**
 * Whether `v` may stop at box `s`: a hintuan it serves, and on a loop, which has no ends to be
 * the end of, a terminal too.
 */
export function isStopOn(v: Direction, s: Hotspot): boolean {
  const isPlace = s.kind === 'hintuan' || (isLoop(v) && s.kind === 'terminal');
  return isPlace && !!s.area && servedBy(s, v.route);
}

/**
 * Where a ride to a row ends (ride.ts, rideCut), of its place's dots sorted
 * along `ride`: the last of the row's own run, from its box on through the
 * place's boxes passed one after another. A box of another place (`others`)
 * passed between two of them ends the run, for that place's row stands between
 * (a station between a mall's terminal and its babaan). A row with no dot of
 * its own, a place it stops at beside its line, ends at the last.
 */
export function runEnd<T extends RunDot>(
  dots: readonly T[],
  rowHotspotId: string,
  ride: readonly LngLat[],
  others: readonly Hotspot[],
): T | undefined {
  let last = dots.findIndex((d) => d.hotspotId === rowHotspotId);
  if (last < 0) return dots[dots.length - 1];
  while (last + 1 < dots.length) {
    const between = sliceLine(ride, dots[last].metres, dots[last + 1].metres);
    if (others.some((s) => passStretches(between, hotspotRing(s)).length > 0)) break;
    last++;
  }
  return dots[last];
}

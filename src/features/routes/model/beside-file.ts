import { haversine, nearestOnSegment, sliceLine, type LngLat } from '@/shared/utils/geo';
import { roundLngLat } from '@/shared/utils/line-precision';

import { travelEndsOf, type BesideStretch } from './beside-source';
import type { Hotspot } from './hotspots';
import { directionLine, type Direction } from './routes';
import { besideStops } from './stops-along';
import { metresOf, pointAlong } from '../geo/passes-along';

/*
 * The beside stops a line file carries (ADR 0013), for the publish: judged on
 * the direction's full line, as the studio links them, and laid on the
 * thinned line the file brings. The publish and the map-data check load this;
 * the public page reads the files.
 */

/**
 * A direction's beside stops for its line file: those the rule finds on
 * `fullLine`, the line as stored, which the studio links by, so a linked
 * beside row has its stretch however the thinning fell. A row linked that the
 * rule does not find beside the line (a link the studio wrote before a box
 * moved, say) gets none, and the map-data check warns of it. Each stretch
 * lies on the direction's own line, the thinned one its file brings, with its
 * ends in metres along it. Whether a place is passed, which leaves it no
 * beside stop, is judged on that thinned line too, the one the app's 5 m pass
 * reads, so a box the thinning moves past 5 m gets a beside stretch rather
 * than neither.
 */
export function besideForFile(
  v: Direction,
  hotspots: readonly Hotspot[],
  fullLine: readonly LngLat[],
): BesideStretch[] {
  const line = directionLine(v);
  if (!v.route || line.length < 2 || fullLine.length < 2) return [];
  const judged = besideStops(fullLine, hotspots, v.route, travelEndsOf(v, hotspots), line);
  const onLine = metresOnThinned(fullLine, line);
  const lineM = metresOf(line).at(-1) ?? 0;
  return judged.map(({ hotspot, from, to }) => {
    const start = onLine(from);
    // At least half a metre, so the stretch is a line however the thinning fell.
    const end = Math.min(lineM, Math.max(onLine(to), start + 0.5));
    return { hotspot, from: start, to: end, stretch: sliceLine(line, start, end) };
  });
}

/**
 * Metres along `full` as metres along `thinned`, the publish's thinning of it
 * (simplifyLine, then 6 decimals): a point on full's segment i lies between the
 * thinned points kept either side of i, and is measured onto that segment, so
 * a line that runs up a spur and back is read the way it is driven. A
 * `thinned` that is not a thinning of `full` (the same line, as a check or a
 * test hands it) reads metres as they are.
 */
function metresOnThinned(
  full: readonly LngLat[],
  thinned: readonly LngLat[],
): (metres: number) => number {
  const kept: number[] = [];
  for (let i = 0; i < full.length && kept.length < thinned.length; i++) {
    const [x, y] = roundLngLat(full[i]);
    const next = thinned[kept.length];
    if (x === next[0] && y === next[1]) kept.push(i);
  }
  // Not a thinning of it, or one that dropped no point: the same line.
  if (kept.length !== thinned.length || kept.length === full.length) return (metres) => metres;
  const fullAlong = metresOf(full);
  const thinnedAlong = metresOf(thinned);
  return (metres) => {
    let i = 0;
    while (i < full.length - 2 && fullAlong[i + 1] <= metres) i++;
    let j = 0;
    while (j < kept.length - 2 && kept[j + 1] <= i) j++;
    const p = pointAlong(full, fullAlong, metres);
    const { point } = nearestOnSegment(p, thinned[j], thinned[j + 1]);
    return Math.min(thinnedAlong[j + 1], thinnedAlong[j] + haversine(thinned[j], point));
  };
}

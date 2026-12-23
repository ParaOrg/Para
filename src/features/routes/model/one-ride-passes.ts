import { lineLength, metresAlong, sliceLine, type LngLat } from '@/shared/utils/geo';

import type { Hotspot } from './hotspots';
import { placeKey } from './places';
import { isLoop, type Direction } from './routes';
import { stopPasses } from './skips-box';
import { drawnFromTheEnd } from './timeline';

/**
 * The ride along the travel line: boarding's nearest place on it to the get-off's nearest after.
 * A box with a bound is where the direction stops at it, which may not be the nearest pass.
 */
export function rideLengthM(
  direction: Direction,
  line: readonly LngLat[],
  from: Hotspot,
  to: Hotspot,
  hasTip: boolean,
): number {
  const whole = lineLength(line);
  const stopM = (s: Hotspot) => {
    const [pass] = s.bound ? stopPasses(line, s, direction) : [];
    return pass ? (pass.from + pass.to) / 2 : undefined;
  };
  const boardM = stopM(from) ?? metresAlong(line, from.point.coordinates);
  const offM = stopM(to);
  if (offM !== undefined && (hasTip || offM > boardM)) return (offM - boardM + whole) % whole;
  const onward = hasTip
    ? [...sliceLine(line, boardM, whole), ...sliceLine(line, 0, boardM)]
    : sliceLine(line, boardM, whole);
  return metresAlong(onward, to.point.coordinates);
}

/** Whether the line was drawn from where the ride ends, as travelLine and the timeline decide it. */
export function isTurnedRound(
  direction: Direction,
  drawn: readonly LngLat[],
  hotspotOf: ReadonlyMap<string, Hotspot>,
): boolean {
  if (isLoop(direction)) return false;
  const head = hotspotOf.get(direction.route?.headHotspotId ?? '');
  const tail = hotspotOf.get(direction.route?.tailHotspotId ?? '');
  const [from, to] = direction.reversed ? [tail, head] : [head, tail];
  return !!from && !!to && drawnFromTheEnd(drawn[0], from, to);
}

/**
 * The last hintuan ridden past before the one at `to`, of the `stops` a direction makes in travel
 * order; null with none between. The place got off at may have a box or two before it, which are no
 * other hintuan; and where the last is the place boarded at, passed again, its name would say to get
 * off right after boarding. A terminal is no hintuan on the way but on a loop, as on the timeline.
 */
export function lastPassedBefore(
  stops: readonly Hotspot[],
  from: number,
  to: number,
  hasTip: boolean,
): Hotspot | null {
  const [board, getOff] = [placeKey(stops[from]), placeKey(stops[to])];
  for (let back = 1; back < stops.length; back += 1) {
    const i = (to - back + stops.length) % stops.length;
    if (i === from) return null;
    const isListed = hasTip || stops[i].kind !== 'terminal';
    const place = placeKey(stops[i]);
    if (isListed && place !== getOff) return place === board ? null : stops[i];
  }
  return null;
}

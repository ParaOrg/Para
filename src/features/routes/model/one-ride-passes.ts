import { lineLength, metresAlong, sliceLine, type LngLat } from '@/shared/utils/geo';

import type { Hotspot } from './hotspots';
import { placeKey } from './places';
import { directionEndHotspots, isLoop, type Direction } from './routes';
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
 * Whether a direction gives a ride from one hintuan to another, their order along it aside. Not
 * between two boxes of one place. Nor, as its timeline has it (timelineFor), from a box of the
 * place it ends at, or to one of the place it leaves: its line may pass either on the way, but the
 * trip has only the End's row and the Start's for them, and would open backwards.
 */
export function ridesBetween(
  direction: Direction,
  hotspotOf: ReadonlyMap<string, Hotspot>,
): (from: Hotspot, to: Hotspot) => boolean {
  const { fromHotspot, toHotspot } = directionEndHotspots(direction);
  const placeOf = (id: string | null) => {
    const box = isLoop(direction) ? undefined : hotspotOf.get(id ?? '');
    return box ? placeKey(box) : null;
  };
  const [start, end] = [placeOf(fromHotspot), placeOf(toHotspot)];
  const hasTwoEnds = start !== end;
  return (from, to) => {
    const [board, getOff] = [placeKey(from), placeKey(to)];
    return board !== getOff && !(hasTwoEnds && (board === end || getOff === start));
  };
}

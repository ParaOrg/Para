import { lineLength, metresAlong, sliceLine, type LngLat } from '@/shared/utils/geo';

import type { Hotspot } from './hotspots';
import { isLoop, type Direction } from './routes';
import { drawnFromTheEnd } from './timeline';

/** The ride along the travel line: boarding's nearest place on it to the get-off's nearest after. */
export function rideLengthM(
  line: readonly LngLat[],
  from: Hotspot,
  to: Hotspot,
  hasTip: boolean,
): number {
  const whole = lineLength(line);
  const boardM = metresAlong(line, from.point.coordinates);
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

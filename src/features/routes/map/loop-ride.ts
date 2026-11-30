import type { Ride } from './direction-arrows';
import type { Ridden } from './use-ride-to';
import { hotspotLabel, type Hotspot } from '../model/hotspots';
import type { TipOnRide } from '../model/loop-tip';
import { tipLine } from '../model/ride';
import type { Direction } from '../model/routes';

/**
 * A lit loop as a ride: its line as drawn, or with its trip open, rotated to
 * leave from its tip (tipLine) with one circle there, named for the tip.
 */
export function loopRide(
  v: Direction,
  hotspots: readonly Hotspot[],
  tipId: string | null,
  ridden: Ridden | null,
  unmarkedId: string | null,
): Ride {
  const line = tipLine(v, hotspots, tipId);
  const tip = tipId === null ? undefined : hotspots.find((s) => s.id === tipId);
  const name = tip ? hotspotLabel(tip) : (v.name ?? '');
  return {
    id: v.id,
    line,
    ...(ridden?.directionId === v.id ? { pale: ridden.pale, isBackwards: ridden.isBackwards } : {}),
    ...(v.id === unmarkedId ? { isUnmarked: true, pale: [line] } : {}),
    from: name,
    to: name,
    fromHotspot: tip?.id ?? null,
    toHotspot: tip?.id ?? null,
    routeCode: v.route?.routeCode ?? null,
    loopEnd: loopEndOf(tip !== undefined, ridden?.directionId === v.id ? ridden.atTip : undefined),
  };
}

/**
 * What a loop's tip wears on the map: nothing with no trip open, its S at rest
 * and on a ride from it, the E where a ride with a start ends there, and a bare
 * circle where a ride passes through it or stops short.
 */
function loopEndOf(hasTip: boolean, atTip: TipOnRide | undefined): Ride['loopEnd'] {
  if (!hasTip) return 'none';
  if (atTip === 'end') return 'end';
  if (atTip === 'through' || atTip === 'outside') return 'bare';
  return 'start';
}

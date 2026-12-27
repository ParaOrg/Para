import { haversine, type LngLat } from '@/shared/utils/geo';

import { ONE_RIDE_WIDE_REACH_M } from './one-ride-options';
import { isRide, riddenDirections, walksTo, type OneRideIndex } from './one-ride-passes';

/**
 * Whether `oneRideOptions` finds any way between `end` and a point, by its own rules at its wider
 * reach: rides that leave from `end`, or, with `isArrival`, that go to it. The directions are read
 * once, here, so asking of many points costs each only its distances.
 */
export function oneRideBetween(
  end: LngLat,
  index: OneRideIndex,
  isArrival: boolean,
): (at: LngLat) => boolean {
  /** Where those rides are got off at, or, arriving at `end`, boarded. */
  const others = new Map<string, LngLat>();
  for (const ridden of riddenDirections(index)) {
    const near = walksTo(end, ridden.stops).flatMap((walkM, at) =>
      walkM <= ONE_RIDE_WIDE_REACH_M ? [at] : [],
    );
    if (near.length === 0) continue;
    for (const [other, { id, point }] of ridden.stops.entries()) {
      if (others.has(id)) continue;
      const isJoined = near.some((own) =>
        isArrival ? isRide(ridden, other, own) : isRide(ridden, own, other),
      );
      if (isJoined) others.set(id, point.coordinates);
    }
  }
  const points = [...others.values()];
  return (at) => points.some((other) => haversine(at, other) <= ONE_RIDE_WIDE_REACH_M);
}

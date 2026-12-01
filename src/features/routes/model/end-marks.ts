import { lineLength, type LngLat } from '@/shared/utils/geo';

import { SAME_M } from './end-boxes';
import type { EndLabels } from './end-labels';

/*
 * How a lit direction's end labels and the stops beyond them wear a ride
 * picked on its trip: on the ride, or outside it on the pale (useRideTo's
 * `ridden.pale`, the way not ridden on either side of it, in travel order).
 */

/**
 * Where one end of a lit direction (`line` in travel order) is drawn, its
 * label (endLabelsAt) or its line's own end; `paled`, outside the ride picked
 * on the trip, in the card's pale; `isRideEnd`, wearing the ride's S or E; and
 * `mark`, which of the two. A label wears its own with nothing picked, and
 * whichever the ride picked has where it starts or ends at the label, either
 * way round: a ride from a stop past the End back to it ends there, its E on
 * the End's label (`isBackwards`, ridden against the line). Otherwise the
 * pick's pin wears them, one of each, and the label the pale outside the ride.
 */
export function endMark(
  line: readonly LngLat[],
  end: 'from' | 'to',
  labels: EndLabels | undefined,
  pale: readonly (readonly LngLat[])[] | undefined,
  isBackwards = false,
): { at: LngLat; paled: boolean; isRideEnd: boolean; mark: 'start' | 'end' } {
  const isFrom = end === 'from';
  // Its own: the origin's S and the destination's E, turned round on a ride picked backwards.
  const own = isFrom !== isBackwards ? 'start' : 'end';
  if (!labels) {
    // A loop's: its line and its pale turn round where the trip leaves, so its tip is matched.
    const tip = isFrom ? line[0] : line[line.length - 1];
    const paled = (pale ?? []).some(
      (l) => l.length > 1 && samePoint(isFrom ? l[0] : l[l.length - 1], tip),
    );
    return { at: tip, paled, isRideEnd: !paled, mark: own };
  }
  const ride = rideAlong(line, labels.lineM, pale);
  const labelM = isFrom ? labels.fromM : labels.toM;
  const paled = isOutsideOf(ride)(labelM);
  // With nothing picked, the ride is the whole trip's, from the Start to the End.
  const isPicked = (pale ?? []).some((l) => l.length > 1);
  if (!ride || !isPicked) return { at: labels[end], paled, isRideEnd: !paled, mark: own };
  // The ride's edge the line reaches first is its S, forward, and its E, ridden back.
  const isAt = (edge: number) => Math.abs(edge - labelM) <= SAME_M;
  const role = (isFirst: boolean) => (isFirst !== isBackwards ? 'start' : 'end');
  if (isAt(ride.from)) return { at: labels[end], paled, isRideEnd: !paled, mark: role(true) };
  if (isAt(ride.to)) return { at: labels[end], paled, isRideEnd: !paled, mark: role(false) };
  return { at: labels[end], paled, isRideEnd: false, mark: own };
}

/** A stop a lit direction passes beyond its moved labels, as the map names it (StationLabels). */
export interface StopBeyond {
  id: string;
  /** Every box it stands for, its own first (PassedStop's). */
  boxIds: readonly string[];
  label: string;
  at: LngLat;
  paled: boolean;
}

/**
 * The hotspots a lit direction passes beyond its moved labels (EndLabels'
 * `beyond`), each with whether it is outside the ride picked on its trip, as
 * the trip's stops along the pale are (StationLabels).
 */
export function stopsBeyond(
  line: readonly LngLat[],
  labels: EndLabels | undefined,
  pale: readonly (readonly LngLat[])[] | undefined,
): StopBeyond[] {
  if (!labels) return [];
  const isOutside = isOutsideOf(rideAlong(line, labels.lineM, pale));
  return labels.beyond.map((s) => ({
    id: s.hotspotId,
    boxIds: s.boxIds,
    label: s.name,
    at: s.at,
    paled: isOutside(s.metres),
  }));
}

/** Whether two points are one: a stretch cut from a line, starting or ending where the line does. */
function samePoint(a: LngLat, b: LngLat): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

/**
 * Where the ride lies along the line, in metres, from the pale on either side
 * of it: the way before it starts at the line's first point, the rest after it
 * ends at its last. The whole line with no ride picked; null with the whole
 * line pale, a start picked alone.
 */
function rideAlong(
  line: readonly LngLat[],
  lineM: number,
  pale: readonly (readonly LngLat[])[] = [],
): { from: number; to: number } | null {
  const drawn = pale.filter((l) => l.length > 1);
  const before = drawn.find((l) => samePoint(l[0], line[0]));
  const rest = drawn.find((l) => samePoint(l[l.length - 1], line[line.length - 1]));
  if (before && before === rest) return null;
  return {
    from: before ? lineLength(before) : 0,
    to: rest ? lineM - lineLength(rest) : lineM,
  };
}

/** Whether a place so many metres along the line is outside the ride: everywhere, with none. */
const isOutsideOf =
  (ride: { from: number; to: number } | null) =>
  (metres: number): boolean =>
    !ride || metres < ride.from - SAME_M || metres > ride.to + SAME_M;

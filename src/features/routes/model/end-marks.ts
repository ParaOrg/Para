import { lineLength, type LngLat } from '@/shared/utils/geo';

import type { EndLabels } from './end-labels';

/*
 * How a lit direction's end labels and the stops beyond them wear a ride
 * picked on its trip: on the ride, or outside it on the pale (useRideTo's
 * `ridden.pale`, the way not ridden on either side of it, in travel order).
 */

/** Closer than this, two places along a line are one. */
const SAME_M = 1;

/**
 * Where one end of a lit direction (`line` in travel order) is drawn, its
 * label (endLabelsAt) or its line's own end; `paled`, outside the ride picked
 * on the trip, in the card's pale; `isRideEnd`, wearing the ride's S or E. A
 * label on the route's own box wears the S or E while the ride reaches it,
 * and the pale outside it; the pick's pin wears them otherwise, one of each.
 */
export function endMark(
  line: readonly LngLat[],
  end: 'from' | 'to',
  labels: EndLabels | undefined,
  pale: readonly (readonly LngLat[])[] | undefined,
): { at: LngLat; paled: boolean; isRideEnd: boolean } {
  const isFrom = end === 'from';
  if (!labels) {
    // A loop's: its line and its pale turn round where the trip leaves, so its tip is matched.
    const tip = isFrom ? line[0] : line[line.length - 1];
    const paled = (pale ?? []).some(
      (l) => l.length > 1 && samePoint(isFrom ? l[0] : l[l.length - 1], tip),
    );
    return { at: tip, paled, isRideEnd: !paled };
  }
  const isOutside = outsideRide(line, labels.lineM, pale);
  const paled = isOutside(isFrom ? labels.fromM : labels.toM);
  return { at: labels[end], paled, isRideEnd: !paled && !isOutside(isFrom ? 0 : labels.lineM) };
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
): { id: string; label: string; at: LngLat; paled: boolean }[] {
  if (!labels) return [];
  const isOutside = outsideRide(line, labels.lineM, pale);
  return labels.beyond.map((s) => ({
    id: s.hotspotId,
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
 * Whether a place so many metres along the line is outside the ride, from the
 * pale on either side of it: the way before it starts at the line's first
 * point, the rest after it ends at its last. Nothing is outside with no ride
 * picked; everything is with the whole line pale, a start picked alone.
 */
function outsideRide(
  line: readonly LngLat[],
  lineM: number,
  pale: readonly (readonly LngLat[])[] = [],
): (metres: number) => boolean {
  const drawn = pale.filter((l) => l.length > 1);
  const before = drawn.find((l) => samePoint(l[0], line[0]));
  const rest = drawn.find((l) => samePoint(l[l.length - 1], line[line.length - 1]));
  if (before && before === rest) return () => true;
  const from = before ? lineLength(before) : 0;
  const to = rest ? lineM - lineLength(rest) : lineM;
  return (metres) => metres < from - SAME_M || metres > to + SAME_M;
}

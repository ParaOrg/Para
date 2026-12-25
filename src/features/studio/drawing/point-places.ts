import { haversine, lineLength, type LngLat, type Segment } from '@/shared/utils/geo';

import { MIN_STREET_M, runsOf } from './streets';

/**
 * Where each point of a drawn line is: the street it stands on and how far along the line it
 * comes, for the points list and the point's card. Pure and from memory: a routed stretch
 * carries its streets (Segment.streets), so nothing is asked of the router.
 */

export interface PointPlace {
  /** The street, "X, corner Y" where the line turns off one; null while the router has not said. */
  street: string | null;
  /** Metres along the line from its first point, as the drawing's whole length counts them. */
  metres: number;
}

/** Segments are never changed in place, so a stretch is measured once however often it is read. */
const lengths = new WeakMap<Segment, number>();

function lengthOf(segment: Segment): number {
  const known = lengths.get(segment);
  if (known !== undefined) return known;
  const metres = lineLength(segment.coordinates);
  lengths.set(segment, metres);
  return metres;
}

/**
 * Each stretch's metres, with the gap before it: a routed stretch starts where the router put the
 * click on the road, up to 25 m from where the last one ended. They add up to the joined line's
 * length (joinSegments).
 */
export function stretchMetres(segments: readonly (Segment | undefined)[]): number[] {
  let end: LngLat | undefined;
  return segments.map((s) => {
    const first = s?.coordinates[0];
    if (!s || !first) return 0;
    const gap = end ? haversine(end, first) : 0;
    end = s.coordinates[s.coordinates.length - 1];
    return gap + lengthOf(s);
  });
}

/** The named street a routed stretch runs on at one end: its last (or first) run worth naming. */
function streetAt(segment: Segment | undefined, end: 'start' | 'end'): string | undefined {
  const named = runsOf(segment).filter((run) => run.name);
  const inOrder = end === 'start' ? named : [...named].reverse();
  return (inOrder.find((run) => run.metres >= MIN_STREET_M) ?? inOrder[0])?.name;
}

/** "Banawe Road, corner Marilag": the second street said short, as a corner is. */
function cornerOf(onto: string, from: string): string {
  return `${from}, corner ${onto.replace(/ (Street|St\.?)$/, '')}`;
}

/** The words for a point between the stretch into it and the stretch out of it. */
function streetBetween(into: Segment | undefined, outOf: Segment | undefined): string | null {
  const from = streetAt(into, 'end');
  const onto = streetAt(outOf, 'start');
  if (from && onto && from !== onto) return cornerOf(onto, from);
  const only = from ?? onto;
  if (only) return only;
  const beside = [into, outOf].filter((s) => s !== undefined);
  if (beside.length === 0) return null;
  if (beside.every((s) => s.snap === 'freehand')) return 'Drawn by hand';
  return beside.some((s) => s.snap === 'snapped' && !s.streets) ? null : 'Unnamed street';
}

/** Every point's street and distance along, in the line's own order. */
export function pointPlaces(
  points: readonly LngLat[],
  segments: readonly (Segment | undefined)[],
): PointPlace[] {
  const metres = stretchMetres(segments);
  let along = 0;
  return points.map((_, i) => {
    along += i === 0 ? 0 : (metres[i - 1] ?? 0);
    return { street: streetBetween(segments[i - 1], segments[i]), metres: along };
  });
}

/** How far along a point is, as the list says it: "0.9 km", metres when that would read as none. */
export function distanceAlong(metres: number): string {
  if (metres < 0.5) return '0 km';
  return metres < 100 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;
}

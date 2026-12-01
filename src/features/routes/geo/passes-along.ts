import { haversine, type LngLat } from '@/shared/utils/geo';

import { passRuns } from './pass-runs';
import type { Ring } from './ring';

/*
 * A line measured along itself: how far each of its points is, where a box is
 * passed in those metres, and the point at so many metres. For the end labels
 * (end-labels.ts), which compare places along a line by metres, never by
 * where the road happens to run, so a line out and back on one road is read
 * the way it is driven.
 */

/** Metres along the line at each of its points. */
export function metresOf(line: readonly LngLat[]): number[] {
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + haversine(line[i - 1], line[i]));
  return along;
}

/**
 * Each pass of the box, as metres along the line: the metres the walk
 * (passRuns) reached each pass's ends at, so a road run out and back past a
 * box is two passes, each where it is driven, however its points fall.
 * `withinM` as passRuns takes it: the 5 m pass unless said, the beside reach
 * (beside.ts) when it is.
 */
export function passesAlong(
  line: readonly LngLat[],
  ring: Ring,
  withinM?: number,
): { from: number; to: number }[] {
  return passRuns(line, ring, withinM).map(({ from, to }) => ({ from, to }));
}

/** The point `metres` along the line (`along`, metresOf's), for metres inside it. */
export function pointAlong(
  line: readonly LngLat[],
  along: readonly number[],
  metres: number,
): LngLat {
  const found = along.findIndex((m) => m >= metres);
  const i = found === -1 ? along.length - 1 : Math.max(found, 1);
  const t = (metres - along[i - 1]) / (along[i] - along[i - 1] || 1);
  const [a, b] = [line[i - 1], line[i]];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

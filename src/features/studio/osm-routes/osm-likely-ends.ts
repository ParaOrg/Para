import { haversine, type LngLat } from '@/shared/utils/geo';

import type { OsmRoute } from './osm-route-schema';
import type { RouteLine } from './seed-points';
import type { LikelyEnds } from '../drawing/end-names';

/*
 * The names on a drawing's two ends, A and B, while it is seeded from an OSM route (Figma
 * 5132:21190): OSM's first and last stop, else the relation's From and To, as the OSM routes
 * page's drawer names them. Only likely ends: the editor picks the real ones, A and B, on the points
 * list.
 */

/** A stop this close to a half's end, where a route goes out and back, names that end. */
export const NEAR_END_M = 150;

type EndsSource = Pick<OsmRoute, 'line' | 'stops' | 'from' | 'to'>;

const isSamePoint = (a: LngLat | undefined, b: LngLat | undefined): boolean =>
  !!a && !!b && a[0] === b[0] && a[1] === b[1];

/** The named stop nearest `at`, within NEAR_END_M; '' for none. */
function stopNear(stops: EndsSource['stops'], at: LngLat | undefined): string {
  if (!at) return '';
  let name = '';
  let nearestM = NEAR_END_M;
  for (const stop of stops) {
    const metres = haversine(stop.point, at);
    if (stop.name && metres <= nearestM) [name, nearestM] = [stop.name, metres];
  }
  return name;
}

/**
 * The likely ends of the part of `route` a drawing was seeded with: the whole route, or one half
 * of one that goes out and back (splitAtTurnaround). An end where the route itself starts or ends
 * takes OSM's first or last stop; a turnaround takes the stop nearest it. With no stop named, the
 * relation's From and To: the route's own start is its From, and its turnaround its To; the
 * route's own end is its To, or, ending the way back, its From again. A drawing turned round since
 * (`isTurned`) starts where the part ends.
 */
export function osmLikelyEnds(
  route: EndsSource,
  part: Pick<RouteLine, 'line'> = route,
  isTurned = false,
): LikelyEnds {
  const first = part.line.at(0);
  const last = part.line.at(-1);
  const isRouteStart = isSamePoint(first, route.line.at(0));
  const isRouteEnd = isSamePoint(last, route.line.at(-1));
  const startStop = isRouteStart ? (route.stops.at(0)?.name ?? '') : stopNear(route.stops, first);
  const endStop = isRouteEnd ? (route.stops.at(-1)?.name ?? '') : stopNear(route.stops, last);
  const start = startStop || (isRouteStart ? route.from : route.to);
  const end = endStop || (isRouteEnd && !isRouteStart ? route.from : route.to);
  const noteFrom = (source: string) =>
    `Likely start, from ${source}. You choose A on the points list.`;
  if (isTurned)
    return {
      start: end,
      end: start,
      startNote: noteFrom(endStop ? 'OSM’s last stop' : 'the OSM route'),
    };
  return { start, end, startNote: noteFrom(startStop ? 'OSM’s first stop' : 'the OSM route') };
}

import type { Hotspot } from './hotspots';
import { placeKey } from './places';
import { directionEndHotspots, isDrawn, type Direction } from './routes';

/**
 * The other routes out of the place `of` starts at: "N more destinations from Novaliches" under a
 * trip (TimelineRouteDetailCard, Figma 3778:3183), and the studio's Other destinations. Every
 * other route with an end, its head or its tail, at any box of that place (placeKey: a terminal
 * and its hintuans) is one row, by its drawn direction leaving the place: Bagong Silang Kanan 5 →
 * Novaliches is listed as its way back, Novaliches → Bagong Silang Kanan 5. A route whose way out
 * is still a slot opens nothing, so it is no row; one that only passes through the place is none
 * either; its own route's way back is SWITCH, not another route. A route with both ends in the
 * place is listed once. Rows keep the order of `all`. A box `hotspots` lacks is a place of its
 * own; an old file's route may carry no ends, and then it has none.
 */
export function otherRoutesFrom<V extends Direction>(
  all: readonly V[],
  of: V,
  hotspots: readonly Pick<Hotspot, 'id' | 'name' | 'informal'>[],
): V[] {
  const places = new Map(hotspots.map((s) => [s.id, placeKey(s)]));
  const placeOf = (hotspotId: string | null): string | null =>
    hotspotId ? (places.get(hotspotId) ?? `box:${hotspotId}`) : null;
  const start = placeOf(directionEndHotspots(of).fromHotspot);
  if (start === null) return [];
  const listed = new Set([of.routeId]);
  const others: V[] = [];
  for (const v of all) {
    if (listed.has(v.routeId) || !isDrawn(v)) continue;
    if (placeOf(directionEndHotspots(v).fromHotspot) !== start) continue;
    listed.add(v.routeId);
    others.push(v);
  }
  return others;
}

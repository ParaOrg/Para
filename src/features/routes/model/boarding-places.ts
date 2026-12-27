import { directionEnds } from './direction-ends';
import type { Hotspot, HotspotLink } from './hotspots';
import { placeKey } from './places';
import { directionEndHotspots, isDrawn, isLoop, type Direction } from './routes';

/*
 * Where each direction can be boarded, for the routes near a point (routes-nearby.ts): every
 * hotspot it is linked to, terminals and hintuans alike, and the hotspot it leaves from, linked or
 * not (directionEnds, as Go here's rides read it); never a box of the place it goes to, where a rider gets off. Neither the links' sequence
 * nor the way the line was drawn says where a direction ends (a tail terminal is often not linked,
 * and a line may be drawn from its far end), so the destination is read from the route's ends, as
 * the trip's timeline reads it (timelineFor). A loop has no ends: every place it passes boards it.
 */

/** The ids of the drawn directions boarded at each hotspot, by the hotspot's id. */
export type BoardingPlaces = ReadonlyMap<string, readonly string[]>;

/** The page holds one list of each per load: the index is made once for them, not per look. */
let made: {
  hotspots: readonly Hotspot[];
  links: readonly HotspotLink[];
  directions: readonly Direction[];
  index: BoardingPlaces;
} | null = null;

/** Where each drawn direction is boarded: each hotspot's directions, each listed once there. */
export function boardingPlaces(
  hotspots: readonly Hotspot[],
  links: readonly HotspotLink[],
  directions: readonly Direction[],
): BoardingPlaces {
  if (made?.hotspots === hotspots && made.links === links && made.directions === directions) {
    return made.index;
  }
  const boxes = new Map(hotspots.map((s) => [s.id, s]));
  const byId = new Map(directions.filter(isDrawn).map((v) => [v.id, v]));
  const at = new Map<string, Set<string>>();
  const board = (hotspotId: string | null, v: Direction) => {
    if (!hotspotId || !boxes.has(hotspotId)) return;
    at.set(hotspotId, (at.get(hotspotId) ?? new Set()).add(v.id));
  };
  for (const link of links) {
    const v = byId.get(link.directionId);
    const box = boxes.get(link.hotspotId);
    if (!v || !box) continue;
    const to = isLoop(v) ? undefined : boxes.get(directionEndHotspots(v).toHotspot ?? '');
    if (to && placeKey(to) === placeKey(box)) continue;
    board(box.id, v);
  }
  for (const v of byId.values()) board(directionEnds(v, boxes).from?.id ?? null, v);
  const index: BoardingPlaces = new Map([...at].map(([id, ids]) => [id, [...ids]] as const));
  made = { hotspots, links, directions, index };
  return index;
}

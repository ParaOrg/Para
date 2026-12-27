import type { BBox, LngLat } from '@/shared/utils/geo';

import { hotspotsInside, hotspotsNearEdge } from './area-hotspots';
import { boxIcon, boxKindWords } from './box-kind';
import type { SearchIconKind } from './search-row-facts-type';
import { boxToOpen, type SearchRow } from './search-rows';
import { reachOfSpot } from './street-rows';
import type { Boundary } from './use-area-boundary';
import type { LandmarksState } from './use-landmarks';
import type { Hotspot } from '../model/hotspots';
import { routesNearHere } from '../model/landmark-search';
import type { FoldedLandmark } from '../model/para-place-names';
import { labelGroups, placeBoxes } from '../model/places';
import { isDrawn, type Direction } from '../model/routes';
import { roundedWalkM } from '../model/walk-words';
import type { AreaOutlineGeometry } from '../published/area-file-schema';

/*
 * What the place card says of a place picked in search (commuter search, ticket 08): where it is
 * on the map, and the routes near it.
 */

/** A route named on the card: its cards open from its name. */
export interface NearRoute {
  routeId: string;
  /** The route's name, its ends: "Cubao – Divisoria". */
  name: string;
}

/** One hintuan or terminal near a picked place, as the card lists it. */
export interface PlaceNear {
  id: string;
  icon: SearchIconKind;
  name: string;
  /** "Hintuan · 90 m away", or by an area "50 m from its edge"; the kind alone for the place's own, or one inside the area. */
  detail: string;
  /** By name, each once whichever ways round stop there. */
  routes: NearRoute[];
}

/**
 * Whether the routes near a place can be told yet: not before the map's own routes are in, nor
 * before the file the place needs, a street's landmark file, with the points along it, or an area's
 * outline (outlineOf). That file failed, both are looked for from their one point, so finding none
 * there is no "none".
 */
export function nearStateOf(
  row: SearchRow,
  hasRoutes: boolean,
  landmarks: LandmarksState['status'],
  outline: Boundary['outline'] | null = null,
): 'waiting' | 'incomplete' | 'whole' {
  if (!hasRoutes || outline === 'loading') return 'waiting';
  if (outline === 'failed') return 'incomplete';
  if (row.type !== 'spot' || landmarks === 'ready') return 'whole';
  return landmarks === 'failed' ? 'incomplete' : 'waiting';
}

/** Where a picked place is: its point, for the pin, and an area's or a street's box to fit. */
export function placeSpot(row: SearchRow): { point: LngLat; box: BBox | null } {
  if (row.type === 'place') return { point: boxToOpen(row.match).point.coordinates, box: null };
  if (row.type === 'area') return { point: row.match.area.label, box: row.match.area.bbox };
  if (row.type === 'spot') return { point: row.match.spot.point, box: row.match.spot.box ?? null };
  return { point: row.match.landmark.point, box: null };
}

/** Every box of a Para place picked, whichever list it was picked from; none for any other. */
const ownBoxes = (row: SearchRow, hotspots: readonly Hotspot[]): Hotspot[] =>
  row.type === 'place' ? placeBoxes(boxToOpen(row.match), hotspots).map(({ box }) => box) : [];

/** A Para place's own stations with an entrance marked, for the card to list; none for any other. */
export const stationsMarked = (row: SearchRow, hotspots: readonly Hotspot[]): Hotspot[] =>
  ownBoxes(row, hotspots).filter(({ entryPoints }) => entryPoints?.length);

/** The points the hintuans are looked for from: every box of a place, every point of a street. */
function reachOf(
  row: SearchRow,
  own: readonly Hotspot[],
  landmarks: readonly FoldedLandmark[],
): LngLat[] {
  if (row.type === 'landmark') return row.match.landmark.reach;
  if (row.type === 'spot') return reachOfSpot(row.match.spot, landmarks);
  if (own.length > 0) return own.map((box) => box.point.coordinates);
  return [placeSpot(row).point];
}

function routesOf(directions: readonly Direction[]): NearRoute[] {
  const byId = new Map(directions.map(({ routeId, route }) => [routeId, route.name]));
  return [...byId]
    .map(([routeId, name]) => ({ routeId, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** An area's hotspots with a route: those inside it by name, or with none, those near its edge. */
function byOutline(
  outline: AreaOutlineGeometry,
  hotspots: readonly Hotspot[],
  isServed: (hotspot: Hotspot) => boolean,
) {
  const inside = hotspotsInside(outline, hotspots).filter(isServed);
  if (inside.length === 0)
    return hotspotsNearEdge(outline, hotspots).filter(({ hotspot }) => isServed(hotspot));
  return inside
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((hotspot) => ({ hotspot, distanceM: 0 }));
}

/**
 * The hintuans and terminals near a picked place with a route to open, nearest first
 * (routesNearHere), a Para place's own boxes before any other. An area lists by its `outline`
 * (byOutline), so a distance is said from its edge; from its point only with no outline to go by. The
 * place's own boxes and what is in the area say their kind alone; a landmark or a street has none,
 * so all say how far, one at its very point too. A hintuan's boxes on both sides of the road are
 * one, as the map labels them (labelGroups).
 */
export function hintuansNearPlace(
  row: SearchRow,
  hotspots: readonly Hotspot[],
  directionsAt: (hotspotId: string) => readonly Direction[],
  landmarks: readonly FoldedLandmark[],
  outline: AreaOutlineGeometry | null = null,
): PlaceNear[] {
  const drawnAt = (id: string) => directionsAt(id).filter(isDrawn);
  const idsAt = (id: string) => drawnAt(id).map((direction) => direction.id);
  const own = ownBoxes(row, hotspots);
  const canHold = outline !== null || own.length > 0;
  const fromWhere = outline ? 'from its edge' : 'away';
  const near = outline
    ? byOutline(outline, hotspots, ({ id }) => idsAt(id).length > 0)
    : routesNearHere(reachOf(row, own, landmarks), hotspots, idsAt);
  return labelGroups(near.map(({ hotspot }) => hotspot)).flatMap(({ ids, name }) => {
    // Nearest first, so a group's first box is its nearest.
    const nearest = near.find(({ hotspot }) => ids.includes(hotspot.id));
    if (!nearest) return [];
    const { hotspot, distanceM } = nearest;
    const kind = boxKindWords(hotspot);
    return [
      {
        id: hotspot.id,
        icon: boxIcon(hotspot),
        name,
        detail:
          canHold && distanceM === 0 ? kind : `${kind} · ${roundedWalkM(distanceM)} m ${fromWhere}`,
        routes: routesOf(ids.flatMap(drawnAt)),
      },
    ];
  });
}

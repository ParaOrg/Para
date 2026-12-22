import type { BBox, LngLat } from '@/shared/utils/geo';

import { boxKindWords } from './area-words';
import { boxIcon } from './commuter-row-facts';
import type { SearchIconKind } from './search-row-facts-type';
import { boxToOpen, type SearchRow } from './search-rows';
import { reachOfSpot } from './street-rows';
import type { LandmarksState } from './use-landmarks';
import type { Hotspot } from '../model/hotspots';
import { routesNearHere, type HintuanNearHere } from '../model/landmark-search';
import type { FoldedLandmark } from '../model/para-place-names';
import { labelGroups, placeBoxes } from '../model/places';
import { isDrawn, type Direction } from '../model/routes';
import { roundedWalkM } from '../model/walk-words';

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

/** One hintuan near a picked place, as the card lists it. */
export interface PlaceNear {
  id: string;
  icon: SearchIconKind;
  name: string;
  /** "Hintuan · 90 m away"; the kind alone for the place's own. */
  detail: string;
  /** By name, each once whichever ways round stop there. */
  routes: NearRoute[];
}

/**
 * Whether the routes near a place can be told yet: not before the map's own routes are in, nor, for
 * a street, before the landmark file, which has the points along it. That file failed, a street is
 * looked for from its one point, so finding none there is no "none".
 */
export function nearStateOf(
  row: SearchRow,
  hasRoutes: boolean,
  landmarks: LandmarksState['status'],
): 'waiting' | 'incomplete' | 'whole' {
  if (!hasRoutes) return 'waiting';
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

/**
 * The hintuans near a picked place with a route to open, nearest first (routesNearHere). A Para
 * place's own boxes come first, its terminal among them, so a terminal never says it has no
 * routes. A hintuan's boxes on both sides of the road are one, as the map labels them (labelGroups).
 */
export function hintuansNearPlace(
  row: SearchRow,
  hotspots: readonly Hotspot[],
  directionsAt: (hotspotId: string) => readonly Direction[],
  landmarks: readonly FoldedLandmark[],
): PlaceNear[] {
  const drawnAt = (id: string) => directionsAt(id).filter(isDrawn);
  const idsAt = (id: string) => drawnAt(id).map((direction) => direction.id);
  const own = ownBoxes(row, hotspots);
  const ownIds = new Set(own.map(({ id }) => id));
  const ownTerminals = own
    .filter(({ kind, id }) => kind === 'terminal' && idsAt(id).length > 0)
    .map((hintuan): HintuanNearHere => ({ hintuan, distanceM: 0, directionIds: [] }));
  const near = [...ownTerminals, ...routesNearHere(reachOf(row, own, landmarks), hotspots, idsAt)];
  return labelGroups(near.map(({ hintuan }) => hintuan)).flatMap(({ ids, name }) => {
    // Nearest first, so a group's first box is its nearest.
    const nearest = near.find(({ hintuan }) => ids.includes(hintuan.id));
    if (!nearest) return [];
    const { hintuan, distanceM } = nearest;
    const kind = boxKindWords(hintuan);
    return [
      {
        id: hintuan.id,
        icon: boxIcon(hintuan),
        name,
        detail: ids.some((id) => ownIds.has(id))
          ? kind
          : `${kind} · ${roundedWalkM(distanceM)} m away`,
        routes: routesOf(ids.flatMap(drawnAt)),
      },
    ];
  });
}

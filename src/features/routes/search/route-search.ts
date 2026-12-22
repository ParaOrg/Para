import { MODE_LABEL } from '../cards/route-modes';
import { hotspotLabel, type Hotspot } from '../model/hotspots';
import { passesModePicks, type ModePicks } from '../model/mode-filter';
import { foldForSearch, matchFolded, qualityRank, type MatchQuality } from '../model/place-search';
import { isDrawn, type Direction } from '../model/routes';
import { vehicleOf, type Vehicle } from '../model/vehicles';

/*
 * Route search (commuter search, ticket 04): a route found by the names on its signboard, the two
 * places it runs between, its generated name ("Cubao – Divisoria") and the text painted on it,
 * matched as place search matches. One row per route, whatever its directions. Kept apart from
 * SearchRow, so the studio's switches over SearchRow stay as they are.
 */

export interface RouteMatch {
  routeId: string;
  /** The route's generated name, the ends: "Cubao – Divisoria". */
  name: string;
  /** What the route rides; null for a mode the design draws no vehicle for (P2P, tricycle). */
  vehicle: Vehicle | null;
  /** How many of its directions a pick opens, a card each: the drawn ones. One for a loop. */
  directionCount: number;
  quality: MatchQuality;
  /** The name that matched, for the bold of the row: an end's name or alias, the name, or the signboard. */
  matchedTerm: string;
}

/** The names a route answers to: its name, its signboard, and each end place's names. */
function termsOf(direction: Direction, hotspotsById: ReadonlyMap<string, Hotspot>): string[] {
  const { route } = direction;
  const terms = [route.name];
  if (route.signboard) terms.push(route.signboard);
  for (const id of [route.headHotspotId, route.tailHotspotId]) {
    const hotspot = id === null ? undefined : hotspotsById.get(id);
    if (hotspot) terms.push(hotspotLabel(hotspot), hotspot.name, ...hotspot.aliases);
  }
  return terms;
}

/**
 * The routes the query matches, best match first, then by name. A route is listed when any of its
 * directions rides a mode `picks` keeps (the map's filter, as Routes near reads it) and is drawn:
 * a pick would open nothing of the others.
 */
export function searchRoutes(
  query: string,
  directions: readonly Direction[],
  hotspots: readonly Hotspot[],
  picks: ModePicks,
): RouteMatch[] {
  const foldedQuery = foldForSearch(query);
  if (foldedQuery === '') return [];
  const hotspotsById = new Map(hotspots.map((hotspot) => [hotspot.id, hotspot]));
  const byRoute = new Map<string, Direction[]>();
  for (const direction of directions) {
    if (!isDrawn(direction) || !passesModePicks(direction, picks)) continue;
    byRoute.set(direction.routeId, [...(byRoute.get(direction.routeId) ?? []), direction]);
  }
  const matches: RouteMatch[] = [];
  for (const [routeId, own] of byRoute) {
    const [first] = own;
    let best: { quality: MatchQuality; term: string } | null = null;
    for (const term of termsOf(first, hotspotsById)) {
      const quality = matchFolded(foldedQuery, foldForSearch(term));
      if (quality && (!best || qualityRank(quality) < qualityRank(best.quality)))
        best = { quality, term };
    }
    if (!best) continue;
    matches.push({
      routeId,
      name: first.route.name,
      vehicle: vehicleOf(first),
      directionCount: own.length,
      quality: best.quality,
      matchedTerm: best.term,
    });
  }
  return matches.sort(
    (a, b) => qualityRank(a.quality) - qualityRank(b.quality) || a.name.localeCompare(b.name),
  );
}

/** One route of the map as a match, whatever was typed: a recent pick's row; null once it is gone. */
export function routeMatchOf(routeId: string, directions: readonly Direction[]): RouteMatch | null {
  const own = directions.filter((one) => one.routeId === routeId && isDrawn(one));
  if (own.length === 0) return null;
  const { name } = own[0].route;
  const vehicle = vehicleOf(own[0]);
  const match = { quality: 'whole', matchedTerm: name } as const;
  return { routeId, name, vehicle, directionCount: own.length, ...match };
}

/** A row's line under its name: the mode's label and the directions, "Jeep · 2 directions". */
export function routeDetail({ vehicle, directionCount }: RouteMatch): string {
  const count = `${directionCount} ${directionCount === 1 ? 'direction' : 'directions'}`;
  return `${vehicle ? MODE_LABEL[vehicle] : 'Route'} · ${count}`;
}

import type { RouteMatch } from './route-search';
import { rowKey, type SearchRow } from './search-rows';
import { withoutRepeatedStreets } from './street-rows';

/*
 * The commuter's results in their groups (commuter search, ticket 06). The commuter's alone: the
 * studio groups its rows by its own chips (search-groups.ts).
 */

export type CommuterGroupKind = 'routes' | 'transit' | 'places' | 'areas';

/** The groups in the order they are listed. */
const GROUP_ORDER: readonly CommuterGroupKind[] = ['routes', 'transit', 'places', 'areas'];

/** Each group's heading (Figma frame 3, 5385:2707). */
export const COMMUTER_GROUP_TITLE = {
  routes: 'Routes',
  transit: 'Hintuans & stations',
  places: 'Places',
  areas: 'Areas & streets',
} satisfies Record<CommuterGroupKind, string>;

/** The most rows a group lists beside the others, and alone, under "View all (N)". */
export const ROWS_PER_GROUP = 3;
export const ROWS_IN_VIEW_ALL = 40;

/** One result: a route, or one of place search's rows. Routes stay out of SearchRow, the studio's too. */
export type CommuterResult = { type: 'route'; match: RouteMatch } | SearchRow;

export interface CommuterGroup {
  kind: CommuterGroupKind;
  /** The rows listed, best first. */
  results: CommuterResult[];
  /** How many "View all" lists: every row found, ROWS_IN_VIEW_ALL at most. */
  total: number;
}

/** A result's key, stable while the results stand. */
export const resultKey = (result: CommuterResult): string =>
  result.type === 'route' ? `route:${result.match.routeId}` : rowKey(result);

/**
 * The group a result is listed in: Para's own places are Hintuans & stations; the area index's
 * areas, the landmark file's barangays and streets and the street files' are Areas & streets;
 * every other landmark, a station OpenStreetMap knows among them, is a Place.
 */
export function commuterGroupOf(result: CommuterResult): CommuterGroupKind {
  if (result.type === 'route') return 'routes';
  if (result.type === 'place') return 'transit';
  if (result.type !== 'landmark') return 'areas';
  const { kind } = result.match.landmark;
  return kind === 'barangay' || kind === 'street' ? 'areas' : 'places';
}

/**
 * The routes and the rows in their groups, each keeping its own order (best first): all of them,
 * ROWS_PER_GROUP rows each, or the one viewed alone, ROWS_IN_VIEW_ALL. A group with no rows is
 * left out, and a major street both the landmark file and a street file hold is listed once.
 */
export function commuterGroups(
  routes: readonly RouteMatch[],
  rows: readonly SearchRow[],
  viewed: CommuterGroupKind | null = null,
): CommuterGroup[] {
  const found: CommuterResult[] = [
    ...routes.map((match) => ({ type: 'route' as const, match })),
    ...withoutRepeatedStreets(rows),
  ];
  const most = viewed ? ROWS_IN_VIEW_ALL : ROWS_PER_GROUP;
  return GROUP_ORDER.filter((kind) => !viewed || kind === viewed).flatMap((kind) => {
    const own = found.filter((result) => commuterGroupOf(result) === kind);
    if (own.length === 0) return [];
    const total = Math.min(own.length, ROWS_IN_VIEW_ALL);
    return [{ kind, results: own.slice(0, most), total }];
  });
}

/** Whether any row listed is OpenStreetMap's: the credit stands under the last group while one is. */
export const listsOsmRow = (groups: readonly CommuterGroup[]): boolean =>
  groups.some(({ kind }) => kind === 'places' || kind === 'areas');

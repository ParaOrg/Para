import type { RouteMatch } from './route-search';
import { rowKey, type SearchRow } from './search-rows';
import { withoutRepeatedStreets } from './street-rows';
import { qualityRank } from '../model/place-search';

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

/** How well a result matched; one whose source does not say counts as a whole match. */
const rankOf = ({ match }: CommuterResult): number => qualityRank(match.quality ?? 'whole');

/**
 * Areas & streets lists three sources, each in its own order: best match first across them, and of
 * equal matches the areas, then the landmark file's, then the street files'.
 */
const inGroupOrder = (kind: CommuterGroupKind, own: CommuterResult[]): CommuterResult[] =>
  kind === 'areas' ? own.sort((a, b) => rankOf(a) - rankOf(b)) : own;

/**
 * The routes and the rows in their groups, best match first: all of them, ROWS_PER_GROUP rows
 * each, or the one viewed alone, ROWS_IN_VIEW_ALL. A group with no rows is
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
  // One pass: a single letter finds thousands.
  const byKind = new Map<CommuterGroupKind, CommuterResult[]>();
  for (const result of found) {
    const kind = commuterGroupOf(result);
    const own = byKind.get(kind);
    if (own) own.push(result);
    else byKind.set(kind, [result]);
  }
  const most = viewed ? ROWS_IN_VIEW_ALL : ROWS_PER_GROUP;
  return GROUP_ORDER.filter((kind) => !viewed || kind === viewed).flatMap((kind) => {
    const own = byKind.get(kind);
    if (!own) return [];
    const total = Math.min(own.length, ROWS_IN_VIEW_ALL);
    return [{ kind, results: inGroupOrder(kind, own).slice(0, most), total }];
  });
}

/** Whether any row listed is OpenStreetMap's: the credit stands under the last group while one is. */
export const listsOsmRow = (groups: readonly CommuterGroup[]): boolean =>
  groups.some(({ kind }) => kind === 'places' || kind === 'areas');

import type { SearchIconKind } from '@/features/routes/search/search-row-facts-type';
import type { SearchRow } from '@/features/routes/search/search-rows';
import { isStreetSpot } from '@/features/routes/search/street-search';

import { PASTED_SPOT_ID } from './pasted-location-spot';

/** What the scope chips narrow the search to ("Search in"): every group, or one of them. */
export type SearchScope = 'all' | 'transit' | 'areas' | 'places' | 'streets';

/** A group of results: the four the chips name, and the pasted spot's "Go to this spot" alone. */
export type SearchGroupKind = Exclude<SearchScope, 'all'> | 'go-to';

/** The chips, in the order they stand. */
export const SEARCH_SCOPES = [
  { scope: 'all', label: 'All' },
  { scope: 'transit', label: 'Transit' },
  { scope: 'areas', label: 'Areas' },
  { scope: 'places', label: 'Places' },
  { scope: 'streets', label: 'Streets' },
] as const satisfies readonly { scope: SearchScope; label: string }[];

/** Each group's heading; the pasted spot's row stands alone, with none. */
export const GROUP_TITLE = {
  'go-to': null,
  transit: 'Transit',
  areas: 'Areas',
  places: 'Places',
  streets: 'Streets',
} satisfies Record<SearchGroupKind, string | null>;

/** What "No … for “q”" says nothing was found of: under a chip, its own group, not every kind. */
export const scopeNoun = (scope: SearchScope): string =>
  scope === 'all' ? 'results' : GROUP_TITLE[scope].toLowerCase();

/** The groups in the order they are listed: Para's own transit first (Studio search proposal). */
const GROUP_ORDER: readonly SearchGroupKind[] = ['go-to', 'transit', 'areas', 'places', 'streets'];

/** The most rows a group lists under All: "4 or 5 a group, about 10 rows in all". */
export const ROWS_PER_GROUP = 4;

/** The most rows a chip lists of its group: a list to scroll, not every street with the word. */
export const ROWS_PER_SCOPE = 40;

export interface SearchGroup {
  kind: SearchGroupKind;
  /** The rows listed, best first. */
  rows: SearchRow[];
  /** How many the group found, before any cut: more than it lists, then "View all (N)". */
  total: number;
}

/**
 * Which group a row is listed in: Para's own places are Transit; the area index's areas and the
 * landmark file's barangays are Areas; its streets and the street files' are Streets; every other
 * landmark (a mall, a school, a station OpenStreetMap knows) and every store is a Place.
 */
export function groupOf(row: SearchRow): SearchGroupKind {
  if (row.type === 'place') return 'transit';
  if (row.type === 'area') return 'areas';
  if (row.type === 'spot') {
    if (row.match.spot.id === PASTED_SPOT_ID) return 'go-to';
    return isStreetSpot(row.match.spot) ? 'streets' : 'places';
  }
  if (row.match.landmark.kind === 'barangay') return 'areas';
  return row.match.landmark.kind === 'street' ? 'streets' : 'places';
}

/**
 * The rows in their groups, in GROUP_ORDER, each group keeping the rows' own order (best first).
 * Under All each lists ROWS_PER_GROUP at most; a chip lists ROWS_PER_SCOPE of its own. The pasted
 * spot's row shows under every chip: it is what the text was. Groups with no rows are left out.
 */
export function groupRows(
  rows: readonly SearchRow[],
  scope: SearchScope,
  rowsPerGroup: number = ROWS_PER_GROUP,
): SearchGroup[] {
  const byKind = new Map<SearchGroupKind, SearchRow[]>();
  for (const row of rows) {
    const kind = groupOf(row);
    const found = byKind.get(kind);
    // Pushed, not copied: a two-letter query can match thousands of streets.
    if (found) found.push(row);
    else byKind.set(kind, [row]);
  }
  return GROUP_ORDER.flatMap((kind) => {
    const found = byKind.get(kind) ?? [];
    const isShown = scope === 'all' || kind === scope || kind === 'go-to';
    if (!isShown || found.length === 0) return [];
    const listed = found.slice(0, scope === 'all' ? rowsPerGroup : ROWS_PER_SCOPE);
    return [{ kind, rows: listed, total: found.length }];
  });
}

/** The rows as the arrow keys go through them: group after group, the headings skipped. */
export function listedRows(groups: readonly SearchGroup[]): SearchRow[] {
  return groups.flatMap((group) => group.rows);
}

/** The group a recent search was found in, by its glyph: so a chip narrows the recent ones too. */
export const ICON_GROUP = {
  terminal: 'transit',
  hintuan: 'transit',
  station: 'transit',
  ferry: 'transit',
  city: 'areas',
  barangay: 'areas',
  place: 'places',
  street: 'streets',
  pin: 'go-to',
} satisfies Record<SearchIconKind, SearchGroupKind>;

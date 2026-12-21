import type { OsmRouteKind } from './osm-route-schema';

/*
 * What the OSM routes page shows (.scratch/osm-routes-page/issues/02-page-and-table.md): the
 * search, the mode tab, the filters, the sort and the page, all kept in the address
 * (osm-table-address.ts) so a link opens the same table.
 */

/** The count tabs: every mode, or one. The only place a mode is chosen. */
export type ModeTab = OsmRouteKind | 'all';

export const MODE_TABS: readonly ModeTab[] = ['all', 'jeepney', 'uv', 'bus', 'rail'];

/** The Last edited popover's presets, counted back from today in Manila. */
export type EditedPreset = '30d' | '90d' | 'year';

export const EDITED_PRESETS: readonly EditedPreset[] = ['30d', '90d', 'year'];

/** The Last edited filter: none, a preset, or a range of Manila days (YYYY-MM-DD, both kept). */
export type EditedFilter =
  | { kind: 'any' }
  | { kind: 'preset'; preset: EditedPreset }
  | { kind: 'range'; from: string; to: string };

/** Why a route needs work before it is traced: a gap in its line, no stops, or cut short. */
export type NeedsWork = 'gaps' | 'no-stops' | 'clipped';

export const NEEDS_WORK: readonly NeedsWork[] = ['gaps', 'no-stops', 'clipped'];

/** Whether a route is drawn in Para (the In Para facet). */
export type InPara = 'yes' | 'no';

export const IN_PARA: readonly InPara[] = ['yes', 'no'];

/** The sortable columns. */
export type SortKey = 'edited' | 'name' | 'ref' | 'gaps';

export const SORT_KEYS: readonly SortKey[] = ['edited', 'name', 'ref', 'gaps'];

export type SortDirection = 'asc' | 'desc';

export interface OsmTableSort {
  key: SortKey;
  direction: SortDirection;
}

export interface OsmTableQuery {
  search: string;
  mode: ModeTab;
  edited: EditedFilter;
  needsWork: readonly NeedsWork[];
  networks: readonly string[];
  inPara: readonly InPara[];
  sort: OsmTableSort;
  /** From 1. */
  page: number;
  /** The route whose drawer is open, by relation id; null while none is. */
  routeId: number | null;
}

/** Newest edit first: what the page opens on. */
export const DEFAULT_SORT: OsmTableSort = { key: 'edited', direction: 'desc' };

export const DEFAULT_QUERY: OsmTableQuery = {
  search: '',
  mode: 'all',
  edited: { kind: 'any' },
  needsWork: [],
  networks: [],
  inPara: [],
  sort: DEFAULT_SORT,
  page: 1,
  routeId: null,
};

/** Whether any filter but the mode tab is in use: Clear filters shows only then. */
export function hasFilters(query: OsmTableQuery): boolean {
  return (
    query.search !== '' ||
    query.edited.kind !== 'any' ||
    query.needsWork.length > 0 ||
    query.networks.length > 0 ||
    query.inPara.length > 0
  );
}

/** The query with every filter but the mode tab cleared, back on page 1; an open drawer stays. */
export function withoutFilters(query: OsmTableQuery): OsmTableQuery {
  return { ...DEFAULT_QUERY, mode: query.mode, sort: query.sort, routeId: query.routeId };
}

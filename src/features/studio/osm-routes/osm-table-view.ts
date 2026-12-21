import {
  inParaCounts,
  modeCounts,
  needsWorkCounts,
  networkCounts,
  type FacetCounts,
  type InParaCounts,
} from './osm-facet-counts';
import type { DrawnState } from './osm-in-para';
import type { OsmRouteIndex, OsmRouteSummary } from './osm-route-schema';
import { filterRoutes } from './osm-table-filter';
import { pageOf, type TablePage } from './osm-table-paging';
import type { ModeTab, OsmTableQuery } from './osm-table-query';
import { sortRoutes } from './osm-table-sort';

/** The index as the page has it: on its way (or asked again after a failure), failed, or here. */
export type OsmIndexState =
  | { status: 'loading' }
  | { status: 'error'; onRetry: () => void }
  | { status: 'ready'; index: OsmRouteIndex };

export interface OsmTableView {
  /** Each count tab's number. */
  modeCounts: Record<ModeTab, number>;
  facetCounts: FacetCounts;
  /** The In Para facet's: the links' own state until they are read. */
  inParaCounts: InParaCounts;
  /** The page of rows the table shows, sorted. */
  page: TablePage<OsmRouteSummary>;
  /** Routes of the chosen mode the filters hide: the empty state says how many. */
  hiddenCount: number;
}

/**
 * Everything the table shows for a query, from the index's routes, today in Manila, and which
 * routes are drawn in Para. Until those are read, the In Para filter is not applied.
 */
export function osmTableView(
  routes: readonly OsmRouteSummary[],
  query: OsmTableQuery,
  today: string,
  drawnState: DrawnState = { status: 'loading' },
): OsmTableView {
  const drawn = drawnState.status === 'ready' ? drawnState.drawn : null;
  const kept = filterRoutes(routes, query, today, drawn);
  const ofMode =
    query.mode === 'all' ? routes.length : routes.filter((r) => r.kind === query.mode).length;
  return {
    modeCounts: modeCounts(routes, query, today, drawn),
    facetCounts: {
      needsWork: needsWorkCounts(routes, query, today, drawn),
      networks: networkCounts(routes, query, today, drawn),
    },
    inParaCounts:
      drawnState.status === 'ready'
        ? { status: 'ready', counts: inParaCounts(routes, query, today, drawnState.drawn) }
        : drawnState,
    page: pageOf(sortRoutes(kept, query.sort), query.page),
    hiddenCount: ofMode - kept.length,
  };
}

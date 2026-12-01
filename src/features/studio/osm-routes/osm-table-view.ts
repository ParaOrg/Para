import type { OsmRouteIndex, OsmRouteSummary } from './osm-route-schema';
import {
  filterRoutes,
  modeCounts,
  needsWorkCounts,
  networkCounts,
  type FacetCounts,
} from './osm-table-filter';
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
  /** The page of rows the table shows, sorted. */
  page: TablePage<OsmRouteSummary>;
  /** Routes of the chosen mode the filters hide: the empty state says how many. */
  hiddenCount: number;
}

/** Everything the table shows for a query, from the index's routes and today in Manila. */
export function osmTableView(
  routes: readonly OsmRouteSummary[],
  query: OsmTableQuery,
  today: string,
): OsmTableView {
  const kept = filterRoutes(routes, query, today);
  const ofMode =
    query.mode === 'all' ? routes.length : routes.filter((r) => r.kind === query.mode).length;
  return {
    modeCounts: modeCounts(routes, query, today),
    facetCounts: {
      needsWork: needsWorkCounts(routes, query, today),
      networks: networkCounts(routes, query, today),
    },
    page: pageOf(sortRoutes(kept, query.sort), query.page),
    hiddenCount: ofMode - kept.length,
  };
}

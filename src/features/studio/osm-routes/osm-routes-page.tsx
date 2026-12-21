import { useMemo } from 'react';

import { manilaDayOf } from './osm-dates';
import type { DrawnState } from './osm-in-para';
import { OsmRoutesView } from './osm-routes-view';
import type { OsmIndexState } from './osm-table-view';
import { useOsmRouteIndexQuery } from './use-osm-route-index-query';
import { useOsmTableQuery } from './use-osm-table-query';
import { useDrawnRoutesQuery } from '../data/use-drawn-routes-query';

/**
 * The OSM routes page at /studio/?view=osm-routes (.scratch/osm-routes-page): the index read
 * with TanStack Query (the picker's query, so a visit reads it once), which routes are drawn in
 * Para (osm_route_link), and the table's query from the address. Its own chunk, loaded by the
 * studio only (lazy-osm-routes-page.ts).
 */
export function OsmRoutesPage() {
  const indexQuery = useOsmRouteIndexQuery({ isEnabled: true });
  const { query, change, replace, closeDrawer, search } = useOsmTableQuery();
  const today = manilaDayOf(new Date());
  const drawnQuery = useDrawnRoutesQuery();
  const { data: drawn, isError: isDrawnError, isFetching: isDrawnFetching, refetch } = drawnQuery;
  // Kept between renders that change none of it: the table's filtering is remembered on it.
  // Asked again after a failure: loading, so Try again is seen to do something. A refetch of
  // links already read (the window refocused) changes nothing here.
  const isFailed = !drawn && isDrawnError && !isDrawnFetching;
  const drawnState = useMemo((): DrawnState => {
    if (drawn) return { status: 'ready', drawn };
    if (isFailed) return { status: 'error', onRetry: () => void refetch() };
    return { status: 'loading' };
  }, [drawn, isFailed, refetch]);

  let indexState: OsmIndexState = { status: 'loading' };
  if (indexQuery.data) indexState = { status: 'ready', index: indexQuery.data };
  // Asked again after a failure: the grey rows, so Try again is seen to do something.
  else if (indexQuery.isError && !indexQuery.isFetching) {
    indexState = { status: 'error', onRetry: () => void indexQuery.refetch() };
  }

  return (
    <OsmRoutesView
      indexState={indexState}
      drawnState={drawnState}
      query={query}
      today={today}
      onChange={change}
      onReplace={replace}
      onCloseDrawer={closeDrawer}
      onSearch={search}
    />
  );
}

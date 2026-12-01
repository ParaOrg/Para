import { manilaDayOf } from './osm-dates';
import { OsmRoutesView } from './osm-routes-view';
import type { OsmIndexState } from './osm-table-view';
import { useOsmRouteIndexQuery } from './use-osm-route-index-query';
import { useOsmTableQuery } from './use-osm-table-query';

/**
 * The OSM routes page at /studio/?view=osm-routes (.scratch/osm-routes-page): the index read
 * with TanStack Query (the picker's query, so a visit reads it once), the table's query from the
 * address. Its own chunk, loaded by the studio only (lazy-osm-routes-page.ts).
 */
export function OsmRoutesPage() {
  const indexQuery = useOsmRouteIndexQuery({ isEnabled: true });
  const { query, change, replace, closeDrawer, search } = useOsmTableQuery();
  const today = manilaDayOf(new Date());

  let indexState: OsmIndexState = { status: 'loading' };
  if (indexQuery.data) indexState = { status: 'ready', index: indexQuery.data };
  // Asked again after a failure: the grey rows, so Try again is seen to do something.
  else if (indexQuery.isError && !indexQuery.isFetching) {
    indexState = { status: 'error', onRetry: () => void indexQuery.refetch() };
  }

  return (
    <OsmRoutesView
      indexState={indexState}
      query={query}
      today={today}
      onChange={change}
      onReplace={replace}
      onCloseDrawer={closeDrawer}
      onSearch={search}
    />
  );
}

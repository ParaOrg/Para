import { useEffect, useMemo } from 'react';

import { OsmFilterBar } from './osm-filter-bar';
import type { DrawnState } from './osm-in-para';
import { OsmModeTabs } from './osm-mode-tabs';
import { OsmPageHeader } from './osm-page-header';
import { OsmRouteDrawer } from './osm-route-drawer';
import { OsmRouteResults } from './osm-route-results';
import { OsmSortMenu } from './osm-sort-menu';
import { OsmTableFooter } from './osm-table-footer';
import { formatCount } from './osm-table-paging';
import type { OsmTableQuery } from './osm-table-query';
import { nextSort } from './osm-table-sort';
import { osmTableView, type OsmIndexState } from './osm-table-view';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';

interface OsmRoutesViewProps {
  indexState: OsmIndexState;
  /** Which OSM routes are drawn in Para (the links). */
  drawnState: DrawnState;
  query: OsmTableQuery;
  /** Today in Manila. */
  today: string;
  /** A change Back undoes: a filter, the sort, a page, a drawer opened. */
  onChange: (next: OsmTableQuery) => void;
  /** A change in the step it is made in: an unknown route dropped. */
  onReplace: (next: OsmTableQuery) => void;
  /** The drawer closed (useOsmTableQuery's closeDrawer). */
  onCloseDrawer: () => void;
  onSearch: (search: string) => void;
}

/**
 * The OSM routes page (Figma 71:9) for an index in any state: the title and the data's date, the
 * search with the filters and the sort, the count tabs, the table (a phone's cards) or what stands
 * in its place, the credit with Previous and Next, and the open route's own panel beside the
 * table, which keeps working while it is open.
 */
export function OsmRoutesView({
  indexState,
  drawnState,
  query,
  today,
  onChange,
  onReplace,
  onCloseDrawer,
  onSearch,
}: OsmRoutesViewProps) {
  const isPhone = useIsPhoneScreen();
  const index = indexState.status === 'ready' ? indexState.index : null;
  // Filtered by In Para, nothing is counted until the links are read: the table says why.
  const isWaitingForLinks = query.inPara.length > 0 && drawnState.status !== 'ready';
  // Filtering 1,000 routes four ways is worth keeping between renders that change neither.
  const view = useMemo(
    () =>
      index && !isWaitingForLinks ? osmTableView(index.routes, query, today, drawnState) : null,
    [index, isWaitingForLinks, query, today, drawnState],
  );
  const extractAt = index?.extractAt ?? null;
  // The drawer's route: any in the index, whether or not the filters list it.
  const opened = index?.routes.find((route) => route.id === query.routeId) ?? null;
  const sortBy = (key: Parameters<typeof nextSort>[1]) =>
    onChange({ ...query, sort: nextSort(query.sort, key), page: 1 });

  // A link to a route the index no longer has: the address drops it.
  const isUnknownRoute = index !== null && query.routeId !== null && opened === null;
  useEffect(() => {
    if (isUnknownRoute) onReplace({ ...query, routeId: null });
  }, [isUnknownRoute, onReplace, query]);
  // One status, always there, whose words change: a status that appears with its words is often
  // not read out.
  let status = '';
  if (indexState.status === 'loading' || (isWaitingForLinks && drawnState.status === 'loading'))
    status = 'Loading OSM routes';
  if (isWaitingForLinks && drawnState.status === 'error')
    status = 'Couldn’t check which routes are in Para';
  if (view)
    status = `${formatCount(view.page.total)} ${view.page.total === 1 ? 'route' : 'routes'}`;

  return (
    <div className="flex min-h-full flex-col bg-para-surface-default font-sn-pro">
      <main
        // On a phone the open route covers the page, which is then out of a keyboard's reach.
        inert={isPhone && opened !== null}
        className="flex flex-col gap-3 p-4 sm:gap-4 sm:p-6 lg:px-10"
        aria-busy={indexState.status === 'loading'}
      >
        <OsmPageHeader extractAt={extractAt} />
        <OsmFilterBar
          query={query}
          counts={view?.facetCounts ?? null}
          inParaCounts={
            view?.inParaCounts ??
            (drawnState.status === 'error' ? drawnState : { status: 'loading' })
          }
          today={today}
          onChange={onChange}
          onSearch={onSearch}
        >
          <div className="lg:ml-auto">
            <OsmSortMenu sort={query.sort} onSortBy={sortBy} />
          </div>
        </OsmFilterBar>
        <OsmModeTabs
          value={query.mode}
          counts={view?.modeCounts ?? null}
          onChange={(mode) => onChange({ ...query, mode, page: 1 })}
        />
        <p role="status" className="sr-only">
          {status}
        </p>
        <OsmRouteResults
          indexState={indexState}
          view={view}
          drawnState={drawnState}
          query={query}
          isPhone={isPhone}
          sort={query.sort}
          onSortBy={sortBy}
          onChange={onChange}
          onOpen={(routeId) => onChange({ ...query, routeId })}
        />
        <OsmTableFooter
          // The title says it where it is seen.
          extractAt={isPhone ? extractAt : null}
          page={view?.page ?? null}
          onPage={(page) => onChange({ ...query, page })}
        />
      </main>
      {opened && index && (
        <OsmRouteDrawer
          key={opened.id}
          summary={opened}
          drawnState={drawnState}
          extractAt={index.extractAt}
          onClose={onCloseDrawer}
        />
      )}
    </div>
  );
}

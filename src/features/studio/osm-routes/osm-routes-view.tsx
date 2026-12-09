import { useEffect, useMemo } from 'react';

import { cn } from '@/shared/utils/cn';

import { OsmFilterBar } from './osm-filter-bar';
import type { DrawnState } from './osm-in-para';
import { OsmModeTabs } from './osm-mode-tabs';
import { OsmPageHeader } from './osm-page-header';
import { OsmRouteDrawer } from './osm-route-drawer';
import { OsmRouteTable } from './osm-route-table';
import { OsmSortMenu } from './osm-sort-menu';
import { OsmTableBody } from './osm-table-body';
import { OsmTableFooter } from './osm-table-footer';
import { formatCount } from './osm-table-paging';
import type { OsmTableQuery } from './osm-table-query';
import { nextSort } from './osm-table-sort';
import { osmTableView, type OsmIndexState } from './osm-table-view';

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
 * The OSM routes page (4997:2760) for an index in any state: the top bar, the title and the
 * data's date, the count tabs, the search and filters, the table or its loading, empty or error
 * state (5001:5024, 5001:4599, 5001:5613), the credit with Previous and Next, and the open
 * route's drawer (4998:3111) beside the table, which keeps working while it is open.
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
    <div className="flex min-h-full flex-col bg-bg-surface">
      <main
        className="flex flex-col gap-4 px-8 pt-7 pb-8"
        aria-busy={indexState.status === 'loading'}
      >
        <OsmPageHeader extractAt={extractAt} />
        <div className="flex items-center gap-4 border-b border-stroke-secondary">
          <div className="flex-1">
            <OsmModeTabs
              value={query.mode}
              counts={view?.modeCounts ?? null}
              onChange={(mode) => onChange({ ...query, mode, page: 1 })}
            />
          </div>
          <p
            role="status"
            className={cn('text-sm/5 font-semibold text-text-primary', !view && 'sr-only')}
          >
            {status}
          </p>
          <div className="pb-1.5">
            <OsmSortMenu sort={query.sort} onSortBy={sortBy} />
          </div>
        </div>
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
        />
        <OsmRouteTable sort={query.sort} onSortBy={sortBy}>
          <OsmTableBody
            indexState={indexState}
            view={view}
            drawnState={drawnState}
            query={query}
            onChange={onChange}
            onOpen={(routeId) => onChange({ ...query, routeId })}
          />
        </OsmRouteTable>
        <OsmTableFooter
          extractAt={extractAt}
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

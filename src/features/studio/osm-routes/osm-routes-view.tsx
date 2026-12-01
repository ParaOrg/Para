import { useMemo } from 'react';

import { FilterIcon } from '@/shared/ui/map-control-icons';
import { InformationIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { OsmFilterBar } from './osm-filter-bar';
import { OsmModeTabs } from './osm-mode-tabs';
import { OsmPageBar } from './osm-page-bar';
import { OsmPageHeader } from './osm-page-header';
import { OsmRouteRow } from './osm-route-row';
import type { OsmRouteIndex } from './osm-route-schema';
import { OsmRouteTable } from './osm-route-table';
import { OsmSkeletonRows } from './osm-skeleton-rows';
import { OsmSortMenu } from './osm-sort-menu';
import { OsmTableFooter } from './osm-table-footer';
import { OsmTableMessage } from './osm-table-message';
import { formatCount } from './osm-table-paging';
import { hasFilters, withoutFilters, type OsmTableQuery } from './osm-table-query';
import { nextSort } from './osm-table-sort';
import { osmTableView } from './osm-table-view';

/** The index as the page has it: on its way (or asked again after a failure), failed, or here. */
export type OsmIndexState =
  | { status: 'loading' }
  | { status: 'error'; onRetry: () => void }
  | { status: 'ready'; index: OsmRouteIndex };

interface OsmRoutesViewProps {
  indexState: OsmIndexState;
  query: OsmTableQuery;
  /** Today in Manila. */
  today: string;
  onChange: (next: OsmTableQuery) => void;
  onSearch: (search: string) => void;
}

/**
 * The OSM routes page (4997:2760) for an index in any state: the top bar, the title and the
 * data's date, the count tabs, the search and filters, the table or its loading, empty or error
 * state (5001:5024, 5001:4599, 5001:5613), and the credit with Previous and Next.
 */
export function OsmRoutesView({
  indexState,
  query,
  today,
  onChange,
  onSearch,
}: OsmRoutesViewProps) {
  const index = indexState.status === 'ready' ? indexState.index : null;
  // Filtering 1,000 routes four ways is worth keeping between renders that change neither.
  const view = useMemo(
    () => (index ? osmTableView(index.routes, query, today) : null),
    [index, query, today],
  );
  const extractAt = index?.extractAt ?? null;
  const sortBy = (key: Parameters<typeof nextSort>[1]) =>
    onChange({ ...query, sort: nextSort(query.sort, key), page: 1 });
  const isEmpty = view?.page.total === 0;
  const hidden = view?.hiddenCount ?? 0;
  // One status, always there, whose words change: a status that appears with its words is often
  // not read out.
  let status = '';
  if (indexState.status === 'loading') status = 'Loading OSM routes';
  if (view)
    status = `${formatCount(view.page.total)} ${view.page.total === 1 ? 'route' : 'routes'}`;

  return (
    <div className="flex min-h-full flex-col bg-bg-surface">
      <OsmPageBar />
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
          today={today}
          onChange={onChange}
          onSearch={onSearch}
        />
        <OsmRouteTable sort={query.sort} onSortBy={sortBy}>
          {indexState.status === 'loading' && <OsmSkeletonRows />}
          {indexState.status === 'error' && (
            <OsmTableMessage
              isError
              icon={<InformationIcon />}
              title="Couldn’t load the OSM routes"
              text="Check your connection, then try again. Nothing you filtered is lost."
              action={{ label: 'Try again', onClick: indexState.onRetry }}
            />
          )}
          {isEmpty && hasFilters(query) && (
            <OsmTableMessage
              icon={<FilterIcon />}
              title="No routes match these filters"
              text={`${formatCount(hidden)} ${hidden === 1 ? 'route' : 'routes'} hidden by filters`}
              action={{ label: 'Clear filters', onClick: () => onChange(withoutFilters(query)) }}
            />
          )}
          {isEmpty && !hasFilters(query) && (
            <OsmTableMessage icon={<InformationIcon />} title="No OSM routes of this kind yet" />
          )}
          {view?.page.rows.map((route) => (
            <OsmRouteRow key={route.id} route={route} />
          ))}
        </OsmRouteTable>
        <OsmTableFooter
          extractAt={extractAt}
          page={view?.page ?? null}
          onPage={(page) => onChange({ ...query, page })}
        />
      </main>
    </div>
  );
}

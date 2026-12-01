import { FilterIcon } from '@/shared/ui/map-control-icons';
import { InformationIcon } from '@/shared/ui/route-icons';

import { formatDay, manilaDayOfTimestamp } from './osm-dates';
import { OsmFilterBar } from './osm-filter-bar';
import { OsmModeTabs } from './osm-mode-tabs';
import { OsmPageBar } from './osm-page-bar';
import { OsmRouteRow } from './osm-route-row';
import type { OsmRouteIndex } from './osm-route-schema';
import { OsmRouteTable } from './osm-route-table';
import { OsmSkeletonRows } from './osm-skeleton-rows';
import { OsmSortMenu } from './osm-sort-menu';
import { OsmTableFooter } from './osm-table-footer';
import { OsmTableMessage } from './osm-table-message';
import { formatCount } from './osm-table-paging';
import { withoutFilters, type OsmTableQuery } from './osm-table-query';
import { nextSort } from './osm-table-sort';
import { NO_FACET_COUNTS, osmTableView } from './osm-table-view';

/** The index as the page has it: on its way, failed, or here. */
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
  const view = index ? osmTableView(index.routes, query, today) : null;
  const extractAt = index?.extractAt ?? null;
  const sortBy = (key: Parameters<typeof nextSort>[1]) =>
    onChange({ ...query, sort: nextSort(query.sort, key), page: 1 });

  return (
    <div className="flex min-h-full flex-col bg-surface">
      <OsmPageBar />
      <main
        className="flex flex-col gap-4 px-8 pt-7 pb-8"
        aria-busy={indexState.status === 'loading'}
      >
        <div className="flex items-end gap-4">
          <div className="flex flex-1 flex-col gap-1">
            <h1 className="text-2xl/8 font-bold text-content-primary">OSM routes</h1>
            <p className="text-sm/5 text-content-tertiary">
              Routes mapped on OpenStreetMap in Metro Manila. Find one, check it, and start a Para
              route from it.
            </p>
          </div>
          {extractAt && (
            <p className="flex items-center gap-1.5 text-xs/4 text-content-tertiary">
              <span aria-hidden className="size-4 *:size-full">
                <InformationIcon />
              </span>
              OSM data of {formatDay(manilaDayOfTimestamp(extractAt))}
            </p>
          )}
        </div>
        <div className="flex items-center gap-4 border-b border-border-primary">
          <div className="flex-1">
            <OsmModeTabs
              value={query.mode}
              counts={view?.modeCounts ?? null}
              onChange={(mode) => onChange({ ...query, mode, page: 1 })}
            />
          </div>
          {view && (
            <p role="status" className="text-sm/5 font-semibold text-content-primary">
              {formatCount(view.page.total)} routes
            </p>
          )}
          <div className="pb-1.5">
            <OsmSortMenu sort={query.sort} onSortBy={sortBy} />
          </div>
        </div>
        <OsmFilterBar
          query={query}
          counts={view?.facetCounts ?? NO_FACET_COUNTS}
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
              action="Try again"
              onAction={indexState.onRetry}
            />
          )}
          {view?.page.total === 0 && (
            <OsmTableMessage
              icon={<FilterIcon />}
              title="No routes match these filters"
              text={`${formatCount(view.hiddenCount)} routes hidden by filters`}
              action="Clear filters"
              onAction={() => onChange(withoutFilters(query))}
            />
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

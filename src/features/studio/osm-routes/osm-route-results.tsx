import type { ReactNode } from 'react';

import { AlertCircleIcon } from '@/design-system/primitives/field-icons';

import { inParaStateOf, type DrawnState } from './osm-in-para';
import { OsmRouteListCard } from './osm-route-list-card';
import { OsmRouteRow } from './osm-route-row';
import { OsmRouteTable } from './osm-route-table';
import { OsmSkeletonCards, OsmSkeletonRows } from './osm-skeleton';
import { SearchIcon } from './osm-table-icons';
import { formatCount } from './osm-table-paging';
import {
  hasFilters,
  withoutFilters,
  type OsmTableQuery,
  type OsmTableSort,
  type SortKey,
} from './osm-table-query';
import type { OsmIndexState, OsmTableView } from './osm-table-view';
import { RouteSign } from '../common/map-signs';
import { PanelEmpty } from '../common/panel-empty';

interface OsmRouteResultsProps {
  indexState: OsmIndexState;
  /** The rows and counts; null until the index is here. */
  view: OsmTableView | null;
  /** Which routes are drawn in Para: each row's badge, and the In Para filter. */
  drawnState: DrawnState;
  query: OsmTableQuery;
  /** A phone lists the routes as cards; anything wider has the table. */
  isPhone: boolean;
  sort: OsmTableSort;
  onSortBy: (key: SortKey) => void;
  onChange: (next: OsmTableQuery) => void;
  onOpen: (routeId: number) => void;
}

/** Said of either read that failed: neither loses what was filtered. */
const FAILED_DETAIL = 'Check your connection, then try again. Nothing you filtered is lost.';

/**
 * The routes the filters keep, a table or a phone's cards, or what stands in their place: grey ones
 * while the index loads, the error with Try again, and nothing kept said one of two ways (filters
 * that keep nothing, with Clear filters; or a mode with no routes at all). Filtered by In Para,
 * they wait for the links too, and say so if they could not be read, rather than list routes the
 * filter would not keep.
 */
export function OsmRouteResults(props: OsmRouteResultsProps) {
  const { indexState, view, drawnState, query, isPhone, sort, onSortBy, onChange, onOpen } = props;
  const isInParaFiltered = query.inPara.length > 0;
  if (indexState.status === 'error') {
    return (
      <Boxed>
        <PanelEmpty
          tone="danger"
          icon={<AlertCircleIcon />}
          title="Couldn’t load the OSM routes"
          detail={FAILED_DETAIL}
          action={{ label: 'Try again', onPress: indexState.onRetry }}
        />
      </Boxed>
    );
  }
  if (isInParaFiltered && drawnState.status === 'error') {
    return (
      <Boxed>
        <PanelEmpty
          tone="danger"
          icon={<AlertCircleIcon />}
          title="Couldn’t check which routes are in Para"
          detail={FAILED_DETAIL}
          action={{ label: 'Try again', onPress: drawnState.onRetry }}
        />
      </Boxed>
    );
  }
  if (view?.page.total === 0) {
    return (
      <Boxed>
        <NothingKept view={view} query={query} onChange={onChange} />
      </Boxed>
    );
  }

  const items = view?.page.rows.map((route) => ({
    route,
    inPara: inParaStateOf(route.id, drawnState),
    isSelected: route.id === query.routeId,
    onOpen,
  }));
  if (isPhone) {
    if (!items) return <OsmSkeletonCards />;
    return (
      <ul aria-label="OSM routes" className="flex flex-col gap-3">
        {items.map((item) => (
          <OsmRouteListCard key={item.route.id} {...item} />
        ))}
      </ul>
    );
  }
  return (
    <OsmRouteTable sort={sort} onSortBy={onSortBy}>
      {items ? (
        items.map((item) => <OsmRouteRow key={item.route.id} {...item} />)
      ) : (
        <OsmSkeletonRows />
      )}
    </OsmRouteTable>
  );
}

interface BoxedProps {
  children: ReactNode;
}

/** What is said in the table's place stands in the table's box. */
function Boxed({ children }: BoxedProps) {
  return <div className="rounded-xl border border-para-border-subtle p-5">{children}</div>;
}

interface NothingKeptProps {
  view: OsmTableView;
  query: OsmTableQuery;
  onChange: (next: OsmTableQuery) => void;
}

function NothingKept({ view, query, onChange }: NothingKeptProps) {
  if (!hasFilters(query)) {
    return (
      <PanelEmpty
        icon={<RouteSign />}
        title="No OSM routes of this kind yet"
        detail="Choose another kind."
      />
    );
  }
  return (
    <PanelEmpty
      icon={<SearchIcon />}
      title="No routes match these filters"
      detail={`${formatCount(view.hiddenCount)} ${view.hiddenCount === 1 ? 'route' : 'routes'} hidden by filters`}
      action={{ label: 'Clear filters', onPress: () => onChange(withoutFilters(query)) }}
    />
  );
}

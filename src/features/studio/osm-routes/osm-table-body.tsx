import { FilterIcon } from '@/shared/ui/map-control-icons';
import { InformationIcon } from '@/shared/ui/route-icons';

import { inParaStateOf, type DrawnState } from './osm-in-para';
import { OsmRouteRow } from './osm-route-row';
import { OsmSkeletonRows } from './osm-skeleton-rows';
import { OsmTableMessage } from './osm-table-message';
import { formatCount } from './osm-table-paging';
import { hasFilters, withoutFilters, type OsmTableQuery } from './osm-table-query';
import type { OsmIndexState, OsmTableView } from './osm-table-view';

interface OsmTableBodyProps {
  indexState: OsmIndexState;
  /** The table's rows and counts; null until the index is here. */
  view: OsmTableView | null;
  /** Which routes are drawn in Para: each row's badge, and the In Para filter. */
  drawnState: DrawnState;
  query: OsmTableQuery;
  onChange: (next: OsmTableQuery) => void;
  onOpen: (routeId: number) => void;
}

/**
 * What the table holds: grey rows while the index loads, the error with Try again, an empty
 * table said one of two ways (filters that keep nothing, with Clear filters; or a mode with no
 * routes at all), or the page's rows. Filtered by In Para, the table waits for the links too, and
 * says so if they could not be read, rather than list routes the filter would not keep.
 */
export function OsmTableBody({
  indexState,
  view,
  drawnState,
  query,
  onChange,
  onOpen,
}: OsmTableBodyProps) {
  const isInParaFiltered = query.inPara.length > 0;
  if (indexState.status === 'loading') return <OsmSkeletonRows />;
  if (indexState.status === 'error') {
    return (
      <OsmTableMessage
        isError
        icon={<InformationIcon />}
        title="Couldn’t load the OSM routes"
        text="Check your connection, then try again. Nothing you filtered is lost."
        action={{ label: 'Try again', onClick: indexState.onRetry }}
      />
    );
  }
  if (isInParaFiltered && drawnState.status === 'loading') return <OsmSkeletonRows />;
  if (isInParaFiltered && drawnState.status === 'error') {
    return (
      <OsmTableMessage
        isError
        icon={<InformationIcon />}
        title="Couldn’t check which routes are in Para"
        text="Check your connection, then try again. Nothing you filtered is lost."
        action={{ label: 'Try again', onClick: drawnState.onRetry }}
      />
    );
  }
  if (!view) return null;
  if (view.page.total === 0 && hasFilters(query)) {
    return (
      <OsmTableMessage
        icon={<FilterIcon />}
        title="No routes match these filters"
        text={`${formatCount(view.hiddenCount)} ${view.hiddenCount === 1 ? 'route' : 'routes'} hidden by filters`}
        action={{ label: 'Clear filters', onClick: () => onChange(withoutFilters(query)) }}
      />
    );
  }
  if (view.page.total === 0) {
    return <OsmTableMessage icon={<InformationIcon />} title="No OSM routes of this kind yet" />;
  }
  return view.page.rows.map((route) => (
    <OsmRouteRow
      key={route.id}
      route={route}
      inPara={inParaStateOf(route.id, drawnState)}
      isSelected={route.id === query.routeId}
      onOpen={onOpen}
    />
  ));
}

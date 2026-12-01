import { useEffect, useState } from 'react';

import { queryFromSearch, searchWithQuery } from './osm-table-address';
import type { OsmTableQuery } from './osm-table-query';
import { STUDIO_ADDRESS_EVENT } from '../maps/studio-view';

/** The history step a drawer's opening adds, marked so its closing can go Back to the one before. */
const DRAWER_STEP = { osmRouteDrawer: true } as const;

function isDrawerStep(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'osmRouteDrawer' in state;
}

/**
 * The table's query, kept in the address (osm-table-address.ts). A change of filter, sort or
 * page is a step Back undoes; typing in the search replaces the step it began, so Back does not
 * walk back a letter at a time.
 */
export function useOsmTableQuery() {
  const [query, setQuery] = useState(() => queryFromSearch(window.location.search));

  useEffect(() => {
    // Back and Forward, and the studio moving itself (the top bar's OSM routes: a fresh table).
    const handleAddress = () => setQuery(queryFromSearch(window.location.search));
    window.addEventListener('popstate', handleAddress);
    window.addEventListener(STUDIO_ADDRESS_EVENT, handleAddress);
    return () => {
      window.removeEventListener('popstate', handleAddress);
      window.removeEventListener(STUDIO_ADDRESS_EVENT, handleAddress);
    };
  }, []);

  const write = (next: OsmTableQuery, isNewStep: boolean) => {
    const url = new URL(window.location.href);
    url.search = searchWithQuery(url.search, next);
    const isDrawerOpened = next.routeId !== null && next.routeId !== query.routeId;
    if (isNewStep) window.history.pushState(isDrawerOpened ? DRAWER_STEP : null, '', url);
    else window.history.replaceState(null, '', url);
    setQuery(next);
  };

  return {
    query,
    /** A filter, the mode, the sort or the page changed: one step in the history. */
    change: (next: OsmTableQuery) => write(next, true),
    /** An unknown route dropped: in the step already there. */
    replace: (next: OsmTableQuery) => write(next, false),
    /**
     * The drawer closed: Back, when its opening was the step before, so no second step for the
     * same table is left behind; else in the step already there.
     */
    closeDrawer: () => {
      if (isDrawerStep(window.history.state)) window.history.back();
      else write({ ...query, routeId: null }, false);
    },
    /** The search typed: back on page 1, in the step the typing began. */
    search: (search: string) => write({ ...query, search, page: 1 }, query.search === ''),
  };
}

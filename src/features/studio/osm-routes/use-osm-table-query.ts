import { useEffect, useState } from 'react';

import { queryFromSearch, searchWithQuery } from './osm-table-address';
import type { OsmTableQuery } from './osm-table-query';
import { STUDIO_ADDRESS_EVENT } from '../maps/studio-view';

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
    if (isNewStep) window.history.pushState(null, '', url);
    else window.history.replaceState(null, '', url);
    setQuery(next);
  };

  return {
    query,
    /** A filter, the mode, the sort or the page changed: one step in the history. */
    change: (next: OsmTableQuery) => write(next, true),
    /** A drawer closed, or an unknown route dropped: in the step already there. */
    replace: (next: OsmTableQuery) => write(next, false),
    /** The search typed: back on page 1, in the step the typing began. */
    search: (search: string) => write({ ...query, search, page: 1 }, query.search === ''),
  };
}

// The public map's parts fetched after its opening page, each its own chunk.

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

// The toasts, fetched the first time the page has something to say: the opening page does not
// carry them. Precached, so they come offline too; a fetch that fails all the same never blanks
// the page, and is asked for again (retryingLazy).
export const PageToasts = retryingLazy(() =>
  retryingImport(() => import('./page-toasts'))().then((module) => module.PageToasts),
);

// The usage counts' switch, fetched as the map's credits' sheet first draws, which waits for it: the
// opening page does not carry it. Precached, as the toasts.
export const UsageCountsBox = retryingLazy(() =>
  retryingImport(() => import('./usage-counts/usage-counts-box'))().then(
    (module) => module.UsageCountsBox,
  ),
);

// The search behind the field (its rows, sources and list), fetched on the field's first focus:
// the field itself is drawn with the opening page, which carries no search. A build with place
// search off (isPlaceSearchShown) never asks for it. Precached, as the toasts.
export const SearchResultsPart = retryingLazy(() =>
  retryingImport(() => import('./search-results-part'))().then(
    (module) => module.SearchResultsPart,
  ),
);

// The cards shown while nothing is open, fetched with the page's first render: the opening page
// does not carry them. Precached, as the toasts.
export const ExploreCards = retryingLazy(() =>
  retryingImport(() => import('./explore-cards'))().then((module) => module.ExploreCards),
);

// The walk to a route near and the way behind where it is boarded, fetched as one is first opened:
// the opening page does not carry them. Precached, as the toasts.
export const WalkToBoard = retryingLazy(() =>
  retryingImport(() => import('@/features/routes/map/walk-to-board'))().then(
    (module) => module.WalkToBoard,
  ),
);

// What the map draws of a Go here trip beside its ride: its walks and its marks, fetched as a way
// is first opened. Precached, as the toasts; the trip's card says it all in words meanwhile.
export const GoHereWayMap = retryingLazy(() =>
  retryingImport(() => import('@/features/routes/map/go-here-way-map'))().then(
    (module) => module.GoHereWayMap,
  ),
);

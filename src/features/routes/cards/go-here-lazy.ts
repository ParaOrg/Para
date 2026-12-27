import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

import { STILL_LOADING } from './still-loading';

// What Go here says under its heading, with the options' search and their fares, and the trip a way
// opens: a chunk of its own, fetched on the first "Go here" and precached with the rest of the
// public page. The sheet is up at once either way; a fetch that fails says so in it and is asked
// for again. The trip comes with the list it is opened from, so it says nothing of its own.
const fetchParts = retryingImport(() => import('./go-here-parts'));

export const GoHereBody = retryingLazy(
  () => fetchParts().then((module) => module.GoHereBody),
  STILL_LOADING,
);

export const GoHereTrip = retryingLazy(() => fetchParts().then((module) => module.GoHereTrip));

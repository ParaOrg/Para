/**
 * What a card says where a part of it would be, while that part's code is slow to come
 * (GoHereSheet, after 2 seconds) or once fetching it has failed and it is asked for again
 * (retryingLazy): the map loader's own slow line (map-loader-markup.ts), looking as a trip's notes
 * do (TripNotes).
 */
export const STILL_LOADING = (
  <p role="status" className="w-full px-4 py-5 font-sn-pro text-sm/5 text-text-tertiary">
    Still loading — your connection seems slow
  </p>
);

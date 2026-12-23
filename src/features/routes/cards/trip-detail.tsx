import { Suspense, useState, type ComponentType } from 'react';

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

import type { TripBodyProps } from './trip-body';
import { offerBeside } from '../model/beside-slot';

// The body's own stylesheet (RouteEndPointLines), opened with the page: with the chunk, one failed
// request for it would leave the lines undrawn until a reload.
import './route-end-point-lines.css';

/*
 * A trip's body (TripBody: its signboards, tiles and stops) is a chunk of its own, out of what both
 * pages open with (the shared code's budget, build-weight.mjs): fetched once the map has settled or
 * a card opens (useTripDetailPrefetch), and precached with the rest of the public page, so a trip
 * opened offline has its tiles and stops too.
 */

export type { TripBodyProps as TripDetailProps } from './trip-body';

type BodyComponent = ComponentType<TripBodyProps>;

/** The body's code once it is in: drawn at once from then on, never through Suspense. */
let fetched: BodyComponent | null = null;

const fetchBody = retryingImport(() => import('./trip-body'));
// The beside stops' reader, the line files' (beside-slot.ts), fetched with the body: a trip has
// rows to cut a ride at beside their boxes from then on, and the code is no part of the opening.
const fetchBeside = retryingImport(() => import('../model/beside-source'));

/** Fetches the body's code, ahead of the first trip or as one opens; again after a failure. */
export function prefetchTripDetail(): Promise<BodyComponent> {
  return Promise.all([fetchBody(), fetchBeside()]).then(([module, besideModule]) => {
    offerBeside(besideModule.besideReader(null));
    fetched = module.TripBody;
    return fetched;
  });
}

/** prefetchTripDetail ahead of the first trip: a fetch that fails is asked for again as one opens. */
export function warmTripDetail(): void {
  prefetchTripDetail().catch((error: unknown) => {
    console.warn("A trip's body could not be fetched ahead; a trip asks for it again.", error);
  });
}

// Once a fetch has failed, while it is asked for again: the map loader's own slow line
// (map-loader-markup.ts), where the tiles would be, looking as a trip's notes do (TripNotes).
const STILL_LOADING = (
  <p role="status" className="w-full px-4 py-5 font-sn-pro text-sm/5 text-text-tertiary">
    Still loading — your connection seems slow
  </p>
);

// For a trip opened before the code is in: it comes a moment later, below the ends, with nothing
// in its place meanwhile; a fetch that fails says so and is asked for again (retryingLazy).
const BodyLater = retryingLazy(prefetchTripDetail, STILL_LOADING);

/**
 * A trip's body, under its ends (TripBody). Drawn at once when its code is in, as it is once the
 * map has settled; otherwise nothing until it comes, or a line saying so once a fetch has failed.
 * Which way is chosen as it first draws and kept, so it is never drawn anew under a rider's finger.
 */
export function TripDetail(props: TripBodyProps) {
  const [Fetched] = useState(() => fetched);
  if (Fetched) return <Fetched {...props} />;
  return (
    <Suspense fallback={null}>
      <BodyLater {...props} />
    </Suspense>
  );
}

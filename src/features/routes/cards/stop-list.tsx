import { Suspense, useState, type ComponentType } from 'react';

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

import type { TimelineRouteDetailProps } from './timeline-route-detail';

/*
 * A trip's stop list (TimelineRouteDetail) is a chunk of its own, out of what
 * both pages open with (the shared code's budget, build-weight.mjs): fetched
 * once the map has settled (useStopListPrefetch), and precached with the rest
 * of the public page, so a trip opened offline lists its stops too.
 */

type StopListComponent = ComponentType<TimelineRouteDetailProps>;

/** The list's code once it is in: drawn at once from then on, never through Suspense. */
let fetched: StopListComponent | null = null;

const fetchStopList = retryingImport(() => import('./timeline-route-detail'));

/** Fetches the stop list's code, ahead of the first trip or as one opens; again after a failure. */
export function prefetchStopList(): Promise<StopListComponent> {
  return fetchStopList().then((module) => {
    fetched = module.TimelineRouteDetail;
    return fetched;
  });
}

// For a trip opened before the code is in: it comes a moment later, below the tiles (the owner,
// 2026-11-30), and a fetch that fails is asked for again (retryingLazy).
const StopListLater = retryingLazy(prefetchStopList);

/**
 * A trip's stops (TimelineRouteDetail). Drawn at once when its code is in, as it is once the map
 * has settled; otherwise nothing until it comes. Which way is chosen as the list first draws and
 * kept, so a list is never drawn anew under a rider's finger.
 */
export function StopList(props: TimelineRouteDetailProps) {
  const [Fetched] = useState(() => fetched);
  if (Fetched) return <Fetched {...props} />;
  return (
    <Suspense fallback={null}>
      <StopListLater {...props} />
    </Suspense>
  );
}

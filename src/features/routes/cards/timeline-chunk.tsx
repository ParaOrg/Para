import { Suspense, useState, type ComponentType } from 'react';

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

import type { TimelineRouteDetailProps } from './timeline-route-detail';
import { offerBeside } from '../model/beside-slot';

/*
 * A trip's timeline (TimelineRouteDetail) is a chunk of its own, out of what
 * both pages open with (the shared code's budget, build-weight.mjs): fetched
 * once the map has settled (useTimelinePrefetch), and precached with the rest
 * of the public page, so a trip opened offline lists its stops too.
 */

type TimelineComponent = ComponentType<TimelineRouteDetailProps>;

/** The timeline's code once it is in: drawn at once from then on, never through Suspense. */
let fetched: TimelineComponent | null = null;

const fetchTimeline = retryingImport(() => import('./timeline-route-detail'));
// The beside stops' reader, the line files' (beside-slot.ts), fetched with the timeline: a trip has
// rows to cut a ride at beside their boxes from then on, and the code is no part of the opening.
const fetchBeside = retryingImport(() => import('../model/beside-source'));

/** Fetches the timeline's code, ahead of the first trip or as one opens; again after a failure. */
export function prefetchTimeline(): Promise<TimelineComponent> {
  return Promise.all([fetchTimeline(), fetchBeside()]).then(([module, besideModule]) => {
    offerBeside(besideModule.besideReader(null));
    fetched = module.TimelineRouteDetail;
    return fetched;
  });
}

// For a trip opened before the code is in: it comes a moment later, below the tiles, with nothing
// in its place meanwhile; a fetch that fails is asked for again (retryingLazy).
const TimelineLater = retryingLazy(prefetchTimeline);

/**
 * A trip's timeline (TimelineRouteDetail). Drawn at once when its code is in, as it is once the map
 * has settled; otherwise nothing until it comes. Which way is chosen as the timeline first draws
 * and kept, so it is never drawn anew under a rider's finger.
 */
export function TimelineChunk(props: TimelineRouteDetailProps) {
  const [Fetched] = useState(() => fetched);
  if (Fetched) return <Fetched {...props} />;
  return (
    <Suspense fallback={null}>
      <TimelineLater {...props} />
    </Suspense>
  );
}

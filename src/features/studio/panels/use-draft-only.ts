import { useMemo } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import { draftOnlyDirections, draftOnlyHotspots, draftOnlyLinks } from '../data/draft-only';
import { useReviewQuery } from '../data/use-review-query';

interface UseDraftOnlyOptions {
  /** Signed out, there are no drafts to read. */
  isSignedIn: boolean;
  directions: readonly DirectionRow[];
  hotspots: readonly HotspotRow[];
}

/**
 * The routes' directions, with the stops of each, and the hotspots that are drafts only, with no
 * approved row: what the sidebar opens them by (draft-only.ts). Read from the drafts list the
 * map's draft lines read.
 */
export function useDraftOnly({ isSignedIn, directions, hotspots }: UseDraftOnlyOptions) {
  const { data: drafts, isFetching, isError } = useReviewQuery({ isEnabled: isSignedIn });
  // Memoized: the lists feed the save target and the sidebar on every render of the workshop.
  const draftHotspots = useMemo(
    () => (drafts ? draftOnlyHotspots(drafts, new Set(hotspots.map((s) => s.id))) : []),
    [drafts, hotspots],
  );
  // Named from the drafted places too: a new route often ends at places made with it.
  const draftDirections = useMemo(
    () =>
      drafts
        ? draftOnlyDirections(drafts, new Set(directions.map((v) => v.routeId)), [
            ...hotspots,
            ...draftHotspots,
          ])
        : [],
    [drafts, directions, hotspots, draftHotspots],
  );
  const draftLinks = useMemo(
    () => (drafts ? draftOnlyLinks(drafts, new Set(directions.map((v) => v.routeId))) : []),
    [drafts, directions],
  );
  return {
    directions: draftDirections,
    links: draftLinks,
    hotspots: draftHotspots,
    /** The drafts are being read, the first time or again after a change. */
    isReading: isFetching,
    isRead: drafts !== undefined,
    hasFailed: isError,
  };
}

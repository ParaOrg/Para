import { useQuery } from '@tanstack/react-query';

import { draftOf } from './drafts';
import { reviewKeys } from './review-keys';
import type { DraftRow } from './review-schema';
import { draftedHotspotIds, draftedSignboards } from './signboards';

/** What a route's draft says of one direction's boards; each null where the approved row stands. */
interface DirectionDraft {
  signboards: string[] | null;
  hotspotIds: string[] | null;
}

const directionDraftOf = (draft: DraftRow | null, directionId: string): DirectionDraft => ({
  signboards: draftedSignboards(draft, directionId),
  hotspotIds: draftedHotspotIds(draft, directionId),
});

/**
 * A direction's boards, and the hotspots it passes, as its route's draft has them. Read under the
 * key the card's lock reads the draft by (use-draft-lock.ts), and parsed in `select`, so a payload
 * that does not parse is this query's error, not a throw in the card.
 */
export function useDirectionDraftQuery(routeId: string, directionId: string) {
  return useQuery({
    queryKey: reviewKeys.draftOf('route', routeId),
    queryFn: () => draftOf('route', routeId),
    select: (draft) => directionDraftOf(draft, directionId),
  });
}

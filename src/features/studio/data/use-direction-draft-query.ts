import { useQuery } from '@tanstack/react-query';

import { isAnothersDraft } from './draft-lock';
import { draftOf } from './drafts';
import { reviewKeys } from './review-keys';
import type { DraftRow } from './review-schema';
import { draftedHotspotIds, draftedSignboards } from './signboards';
import { useStudioSession } from '../auth/use-studio-session';

/** What a route's draft says of one direction's boards; each null where the approved row stands. */
interface DirectionDraft {
  signboards: string[] | null;
  hotspotIds: string[] | null;
}

// Another editor's draft is not this one's to see as the route's: the approved row stands, as it
// does for Edit route (route-to-edit.ts).
const directionDraftOf = (
  draft: DraftRow | null,
  directionId: string,
  userId: string | null,
): DirectionDraft => {
  const own = userId !== null && isAnothersDraft(draft, userId) ? null : draft;
  return {
    signboards: draftedSignboards(own, directionId),
    hotspotIds: draftedHotspotIds(own, directionId),
  };
};

/**
 * A direction's boards, and the hotspots it passes, as the editor's own draft of its route has them.
 * Read under the key the card's lock reads the draft by (use-draft-lock.ts), and parsed in
 * `select`, so a payload that does not parse is this query's error, not a throw in the card.
 */
export function useDirectionDraftQuery(routeId: string, directionId: string) {
  const userId = useStudioSession()?.user.id ?? null;
  return useQuery({
    queryKey: reviewKeys.draftOf('route', routeId),
    queryFn: () => draftOf('route', routeId),
    select: (draft) => directionDraftOf(draft, directionId, userId),
  });
}

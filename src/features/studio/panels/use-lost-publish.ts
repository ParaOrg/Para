import { useRef } from 'react';

import { PUBLISHED_ALREADY, publishFailed, PublishUnansweredError } from './not-published';
import { isSaved } from '../data/is-saved';
import type { DraftKind } from '../data/review-schema';

/**
 * A form's publish that had no answer: a new route or place may be on the map by then, and a second
 * draft of it, stored as new, could never be approved.
 */
export function useLostPublish(kind: DraftKind) {
  const mayBePublished = useRef(false);
  return {
    /** Before a new one is saved again: throws when it was published after all. */
    check: async (newId: string) => {
      if (!mayBePublished.current) return;
      if (await isSaved(kind, newId)) throw new Error(PUBLISHED_ALREADY);
      mayBePublished.current = false;
    },
    /** What to say of a publish that failed. */
    failed: (err: unknown): Error => {
      const said = publishFailed(err);
      mayBePublished.current = said instanceof PublishUnansweredError;
      return said;
    },
  };
}

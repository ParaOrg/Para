import { NOT_PUBLISHED } from './save-intent';
import { RecordingsUnreadError } from '../data/draft-recordings';
import { reviewMessage } from '../data/review-commands';
import type { ReviewResult } from '../data/review-schema';

/** Said when a form's Publish stored its draft and the publish was refused: why, and what to do. */
export const notPublished = (refused: ReviewResult): string =>
  // Approve would be refused again, so it is not what to press.
  refused.withdrawn
    ? `Saved as a draft, not published. ${refused.withdrawn}`
    : `${NOT_PUBLISHED} ${reviewMessage(refused)}`;

/** The draft is stored, and the publish itself had no answer: it may have been made, or not. */
export const publishFailed = (err: unknown): Error => {
  const why = err instanceof Error ? err.message : String(err);
  return new Error(
    err instanceof RecordingsUnreadError
      ? `Saved as a draft. ${why}`
      : `Saved as a draft. Para could not say whether it was published (${why}). Press Publish again.`,
    { cause: err },
  );
};

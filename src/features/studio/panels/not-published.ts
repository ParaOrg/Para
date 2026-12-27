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
export class PublishUnansweredError extends Error {}

/** Said when a form's Publish stored its draft and the publish then failed. */
export const publishFailed = (err: unknown): Error => {
  const why = err instanceof Error ? err.message : String(err);
  if (err instanceof RecordingsUnreadError)
    return new Error(`Saved as a draft. ${why}`, { cause: err });
  return new PublishUnansweredError(
    `Saved as a draft. Para could not say whether it was published (${why}). Check the map before you press Publish again: it may be there already.`,
    { cause: err },
  );
};

/** Said when a new route or place's Publish was made after all, its answer lost. */
export const PUBLISHED_ALREADY =
  'This is on the map already: the last Publish went through. Nothing was saved now. Leave this drawing, then open it from the map to change it.';

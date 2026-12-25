import { NOT_PUBLISHED } from './save-intent';
import { reviewMessage } from '../data/review-commands';
import type { ReviewResult } from '../data/review-schema';

/** Said when a form's Publish stored its draft and the publish was refused: why, and what to do. */
export const notPublished = (refused: ReviewResult): string =>
  // Approve would be refused again, so it is not what to press.
  refused.withdrawn
    ? `Saved as a draft, not published. ${refused.withdrawn}`
    : `${NOT_PUBLISHED} ${reviewMessage(refused)}`;

import type { SaveToast } from './save-toasts';
import { reviewMessage } from '../data/review-commands';
import type { ReviewResult } from '../data/review-schema';

/** What the toast says of a discarded draft: a problem when a recording it used may still say so. */
export function discardedToast(result: ReviewResult): SaveToast {
  return {
    kind: result.usesLeft === undefined ? 'success' : 'problem',
    text: reviewMessage(result),
  };
}

import { cardStatusOf } from './card-status';
import { needsContributor, type UploadStatus } from '../uploads/upload-state';

export interface SavedCardWords {
  title: string;
  text: string;
  /** Its upload failed and will not go by itself: the card is orange, and says why. */
  hasFailed: boolean;
  /** Sending it again may work: the card offers Try again. */
  canRetry: boolean;
}

/** What the card after a save says (3d and 3e, 5449:8398 and 5449:8686), by where its upload stands. */
export function savedCardWordsOf(status: UploadStatus, isOnline: boolean): SavedCardWords {
  const { tone } = cardStatusOf(status, isOnline);
  if (status.state === 'failed' && needsContributor(status)) {
    const canRetry = tone === 'retry';
    return {
      title: canRetry ? 'Not uploaded yet' : 'Not uploaded',
      text: status.message,
      hasFailed: true,
      canRetry,
    };
  }
  return {
    title: 'Saved',
    // Not sent by itself: no consent to the current terms yet, uploads off here, or taken off Para.
    text: tone === 'quiet' ? 'Kept on this phone.' : 'Thank you! It goes to Para by itself.',
    hasFailed: false,
    canRetry: false,
  };
}

import type { UploadStatus } from '../uploads/upload-state';
import { UPLOAD_WORDS } from '../uploads/upload-words';

/** A toast's words: its title, and one more line. */
export interface ToastWords {
  title: string;
  body: string;
}

/**
 * A save the page tells of, as it stood the moment it was saved, and how many saves it has told
 * of. Its words are made where the toasts are drawn, so they load with the toasts' code and not in
 * the page's opening.
 */
export interface RouteRecordedGiven {
  /** The saved route's upload. */
  status: UploadStatus;
  /** Whether the phone had a connection. */
  isOnline: boolean;
  /** Points the phone could not keep of this ride, said as their own problem toast. */
  failedFixWrites: number;
  times: number;
}

/** Where the saved route's upload goes from here, by its state the moment it was saved. */
function uploadWords(status: UploadStatus, isOnline: boolean): string {
  switch (status.state) {
    // Checking: the bot check asks for its tap on Record itself (UploadCheck), then it goes.
    case 'uploading':
    case 'uploaded':
    case 'checking':
      return UPLOAD_WORDS[status.state].toast;
    case 'waiting':
      if (isOnline && status.isAgreementPending) return UPLOAD_WORDS.waiting.toast.agreement;
      return isOnline ? UPLOAD_WORDS.waiting.toast.online : UPLOAD_WORDS.waiting.toast.offline;
    // Failed: sent again by itself, as a waiting one is; History says why it failed.
    case 'failed':
      return isOnline ? UPLOAD_WORDS.failed.toast.online : UPLOAD_WORDS.failed.toast.offline;
    // Not sent by itself: its account has yet to agree, or it was kept back.
    case 'held':
      return UPLOAD_WORDS.held.toast[status.needsConsent ? 'needsConsent' : 'kept'];
    // Uploads are off here.
    case 'unavailable':
    case 'removed':
      return UPLOAD_WORDS[status.state].toast;
  }
}

/** "Route recorded", with where the route goes next. */
export function routeRecordedWords(status: UploadStatus, isOnline: boolean): ToastWords {
  return { title: 'Route recorded', body: uploadWords(status, isOnline) };
}

/** The points of the ride the phone could not keep, as a problem; null when it kept them all. */
export function pointsLostWords(failedFixWrites: number): ToastWords | null {
  if (failedFixWrites <= 0) return null;
  const points = failedFixWrites === 1 ? '1 point' : `${failedFixWrites} points`;
  return {
    title: 'Part of the ride wasn’t kept',
    body: `The phone couldn’t keep ${points} of this recording.`,
  };
}

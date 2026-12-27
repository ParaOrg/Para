import type { UploadStatus } from './upload-state';

// Each said for more than one state, so written once.
const WAITING_FOR_SIGNAL = 'Waiting for signal';
const SENDING = 'Sending…';
const ONLY_ON_PHONE = 'Only on this phone';

/**
 * Each upload state in words, as a recording's card says it: a short line that stays and changes
 * as the upload does. Which words show when is decided by card-status.ts.
 */
export const UPLOAD_WORDS = {
  waiting: { online: 'Waiting to send', offline: WAITING_FOR_SIGNAL },
  checking: SENDING,
  uploading: SENDING,
  uploaded: 'Uploaded',
  // Any other failure's card says its own brief reason (upload-failures.ts).
  failed: { offline: WAITING_FOR_SIGNAL, retry: 'Not uploaded. Try again' },
  removed: { byEditor: 'Removed by an editor', byYou: ONLY_ON_PHONE },
  held: ONLY_ON_PHONE,
  unavailable: ONLY_ON_PHONE,
} as const satisfies Record<UploadStatus['state'], unknown>;

/** The ride sheet's Status for one on this phone, not on Para, that can be sent (card-status.ts). */
export const TAP_TO_UPLOAD = 'Tap to upload';

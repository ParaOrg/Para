import { useState } from 'react';

import { savedCardWordsOf } from './history/saved-card-words';
import type { Recording } from './storage/recording-schema';
import type { Uploads } from './uploads/use-uploads';

interface ClosedCard {
  recordingId: string;
  /** Whether it said the upload had failed as it closed. */
  hadFailed: boolean;
}

interface SavedCardState {
  /** The recording whose card is to show, or null. */
  recording: Recording | null;
  close: () => void;
}

/**
 * The card a save ends on, until the contributor closes it. Closed as saved, it opens once more if
 * the upload then fails in a way only the contributor can mend: said on Record, not only in History.
 */
export function useSavedCard(
  lastSaved: Recording | null,
  statusOf: Uploads['statusOf'],
): SavedCardState {
  const [closed, setClosed] = useState<ClosedCard | null>(null);
  if (!lastSaved) return { recording: null, close: () => undefined };
  // Whether the phone is online changes the card's words, never whether the upload has failed.
  const { hasFailed } = savedCardWordsOf(statusOf(lastSaved), true);
  const isClosed = closed?.recordingId === lastSaved.id && (closed.hadFailed || !hasFailed);
  return {
    recording: isClosed ? null : lastSaved,
    close: () => setClosed({ recordingId: lastSaved.id, hadFailed: hasFailed }),
  };
}

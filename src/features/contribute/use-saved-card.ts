import { useState } from 'react';

import type { Recording } from './storage/recording-schema';
import { needsContributor } from './uploads/upload-state';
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
 * Never for a recording no longer among `saved`, the ones this phone keeps: deleted, it is gone.
 */
export function useSavedCard(
  lastSaved: Recording | null,
  saved: readonly Recording[],
  statusOf: Uploads['statusOf'],
): SavedCardState {
  const [closed, setClosed] = useState<ClosedCard | null>(null);
  if (!lastSaved || !saved.some(({ id }) => id === lastSaved.id))
    return { recording: null, close: () => undefined };
  const hasFailed = needsContributor(statusOf(lastSaved));
  const isClosed = closed?.recordingId === lastSaved.id && (closed.hadFailed || !hasFailed);
  return {
    recording: isClosed ? null : lastSaved,
    close: () => setClosed({ recordingId: lastSaved.id, hadFailed: hasFailed }),
  };
}

import { useMemo } from 'react';

import type { RecordingState } from './recorder/recording-state';
import { useAnothersRide } from './recorder/use-anothers-ride';
import { isAnothersRide } from './storage/ride-owner';

interface OwnRides {
  /** The recorder as the account signed in may see it: its own rides, and none of another's. */
  recording: RecordingState;
  /** How many rides of other accounts wait unsent on this phone. */
  othersWaitingCount: number;
}

/** What of the recorder is `accountId`'s, on a phone that may hold another account's rides too. */
export function useOwnRides(recording: RecordingState, accountId: string | null): OwnRides {
  const isAnothersInHand = useAnothersRide(recording, accountId);
  const { saved: all, lastSaved } = recording;
  // Kept while neither changes: a new list is what has the uploads look again.
  const saved = useMemo(
    () => all.filter((ride) => !isAnothersRide(ride, accountId)),
    [all, accountId],
  );
  const own: RecordingState = {
    ...recording,
    saved,
    lastSaved: isAnothersRide(lastSaved, accountId) ? null : lastSaved,
  };
  return {
    // Nothing in hand, and not ready for a ride of one's own until it is put away.
    recording: isAnothersInHand
      ? { ...own, phase: 'loading', current: null, fixes: [], kept: [], figures: null }
      : own,
    othersWaitingCount: all.filter(
      (ride) => ride.upload === undefined && isAnothersRide(ride, accountId),
    ).length,
  };
}

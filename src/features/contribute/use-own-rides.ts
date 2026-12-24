import { useMemo, useState } from 'react';

import {
  ANOTHERS_RIDE_PROBLEM,
  ANOTHERS_RIDE_REFUSED_PROBLEM,
  STORAGE_PROBLEM,
} from './notices/recorder-problems';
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
  const anothers = useAnothersRide(recording, accountId);
  const [startsRefused, setStartsRefused] = useState(0);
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
  const othersWaitingCount = all.filter(
    (ride) => ride.upload === undefined && isAnothersRide(ride, accountId),
  ).length;
  if (anothers === 'none') return { recording: own, othersWaitingCount };
  // Nothing in hand, and no ride of one's own until it is put away. One the phone will not save
  // holds up Start alone: History, Account and Logout are open.
  const isRefused = recording.problem?.id === STORAGE_PROBLEM.id;
  const reason = isRefused ? ANOTHERS_RIDE_REFUSED_PROBLEM : ANOTHERS_RIDE_PROBLEM;
  const without = { ...own, current: null, fixes: [], kept: [], figures: null };
  return {
    recording:
      anothers === 'leaving'
        ? { ...without, phase: 'loading' }
        : {
            ...without,
            phase: 'ready',
            problem: { ...reason, timesAsked: startsRefused },
            start: () => setStartsRefused((times) => times + 1),
          },
    othersWaitingCount,
  };
}

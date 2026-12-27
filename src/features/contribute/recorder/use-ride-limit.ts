import { useEffect, useRef, useState } from 'react';

import { rideLimitAt, rideLimitStage, type RideLimitStage } from './ride-limit';

interface StageOfRide {
  startedAt: number;
  stage: RideLimitStage;
}

/**
 * How near the recording begun at `startedAt` is to its limit, and `onReached`, once it passes it
 * still recording. The clock is read each second and as the page wakes: a timer set for the limit
 * itself would run late after a sleep.
 */
export function useRideLimit(
  startedAt: number | null,
  isRecording: boolean,
  onReached: (limitAt: number) => void,
): RideLimitStage {
  const [known, setKnown] = useState<StageOfRide | null>(null);
  const latestReached = useRef(onReached);
  useEffect(() => {
    latestReached.current = onReached;
  });

  useEffect(() => {
    if (startedAt === null) return;
    const check = () => {
      const stage = rideLimitStage(startedAt, Date.now());
      setKnown((before) =>
        before?.startedAt === startedAt && before.stage === stage ? before : { startedAt, stage },
      );
      if (stage === 'over' && isRecording) latestReached.current(rideLimitAt(startedAt));
    };
    const timer = setInterval(check, 1000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [startedAt, isRecording]);

  return known !== null && known.startedAt === startedAt ? known.stage : 'clear';
}

import { useEffect, useState } from 'react';

import {
  creditsLineTime,
  isCreditsLineShown,
  watchCreditsLine,
  type CreditsLineFacts,
  type CreditsLineTime,
  type MovingMap,
} from './credits-line';

/**
 * Whether the credits' line shows: from the map's first sight until its time is over
 * (creditsLineTime, watchCreditsLine), then never again on this visit.
 */
export function useCreditsLine(map: MovingMap | null, facts: CreditsLineFacts): boolean {
  const [last, setLast] = useState<CreditsLineTime>('not-begun');
  const time = creditsLineTime(last, facts);
  if (time !== last) setLast(time);
  const isCounting = time === 'counting';
  useEffect(() => {
    if (!map || !isCounting) return;
    return watchCreditsLine(() => setLast('over'), { map, page: document });
  }, [map, isCounting]);
  return isCreditsLineShown(time, facts);
}

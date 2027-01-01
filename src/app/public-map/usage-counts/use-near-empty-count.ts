import { useEffect, useRef } from 'react';

import { afterVisible } from './after-visible';
import { countNearEmpty } from './usage-counts';

/** How long the list stands before it is believed. */
const SETTLED_MS = 2000;

interface NearList {
  /** The routes near are listed from the commuter's own place, every route in and none filtered out. */
  isFromCommuter: boolean;
  isEmpty: boolean;
}

/**
 * Counts a visit whose first list from the commuter's own place has no route in it, 2 seconds after
 * it came (usage-counts.ts). One that has routes is told to nobody: it would say that the phone is
 * near a Para route, and so where it is.
 */
export function useNearEmptyCount({ isFromCommuter, isEmpty }: NearList): void {
  const isEmptyNow = useRef(isEmpty);
  const isSettled = useRef(false);
  useEffect(() => {
    isEmptyNow.current = isEmpty;
  }, [isEmpty]);
  useEffect(() => {
    if (!isFromCommuter || isSettled.current) return;
    return afterVisible(SETTLED_MS, () => {
      isSettled.current = true;
      if (isEmptyNow.current) countNearEmpty();
    });
  }, [isFromCommuter]);
}

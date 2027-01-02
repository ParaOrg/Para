import { useEffect } from 'react';

import { FIX_WAIT_MS } from './locator-rules';

/**
 * Ends the hush over a "no fix" that stands, FIX_WAIT_MS after the last look (`taps`), the longest
 * the browser may look: a look with a watch not yet quiet starts no new one, which may have no
 * more to say. The end of it says a note again. Returns `isHushed`.
 */
export function useHush(
  isHushed: boolean,
  taps: number,
  setIsHushed: (isHushed: boolean) => void,
): boolean {
  useEffect(() => {
    if (!isHushed) return;
    const timer = window.setTimeout(() => setIsHushed(false), FIX_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [isHushed, taps, setIsHushed]);
  return isHushed;
}

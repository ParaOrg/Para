import { useEffect, useRef } from 'react';

/**
 * Calls `tryAgain` when what stopped the last try may have passed: the phone is back online, or the
 * page back at the front.
 */
export function useWhenBack(isOn: boolean, tryAgain: () => void): void {
  const latest = useRef(tryAgain);
  useEffect(() => {
    latest.current = tryAgain;
  });
  useEffect(() => {
    if (!isOn) return;
    const handleOnline = () => latest.current();
    const handleVisible = () => {
      if (document.visibilityState === 'visible') latest.current();
    };
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisible);
    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, [isOn]);
}

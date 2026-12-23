import { useEffect, useRef } from 'react';

/**
 * Calls `sendAgain` when what stopped a send may have passed: the phone is back online, or the page
 * back at the front.
 */
export function useSendAgain(isAvailable: boolean, sendAgain: () => void): void {
  const latest = useRef(sendAgain);
  useEffect(() => {
    latest.current = sendAgain;
  });
  useEffect(() => {
    if (!isAvailable) return;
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
  }, [isAvailable]);
}

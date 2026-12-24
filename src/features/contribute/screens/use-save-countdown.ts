import { useEffect, useRef } from 'react';

/** How long the Save form waits for a hand before it saves the recording with what was said. */
const SAVE_FORM_MS = 600_000;

/**
 * Calls `onExpire` once the form has been left alone for SAVE_FORM_MS. The function it gives back
 * starts the wait again: any hand on the form calls it. While `isHeld` (a sheet or a question open
 * over the form) no time passes: the form never saves itself under something the contributor is
 * answering.
 */
export function useSaveCountdown(onExpire: () => void, isHeld: boolean): () => void {
  const lastTouch = useRef(0);
  const latestExpire = useRef(onExpire);
  const hasExpired = useRef(false);
  const isHeldNow = useRef(isHeld);

  useEffect(() => {
    latestExpire.current = onExpire;
    isHeldNow.current = isHeld;
  });

  useEffect(() => {
    lastTouch.current = Date.now();
    const timer = setInterval(() => {
      if (isHeldNow.current) lastTouch.current = Date.now();
      if (hasExpired.current || Date.now() - lastTouch.current < SAVE_FORM_MS) return;
      hasExpired.current = true;
      latestExpire.current();
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return () => {
    lastTouch.current = Date.now();
  };
}

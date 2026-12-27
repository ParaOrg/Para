import { useEffect, useRef, type RefObject } from 'react';

/**
 * Try again goes while what could not be read is read once more: the panel it was in has the focus
 * then, not the page, where the keyboard would start again.
 */
export function useKeptFocus(isReading: boolean, panelRef: RefObject<HTMLElement | null>): void {
  const wasReading = useRef(isReading);
  useEffect(() => {
    const isReadAgain = isReading && !wasReading.current;
    wasReading.current = isReading;
    if (isReadAgain && document.activeElement === document.body)
      panelRef.current?.focus({ preventScroll: true });
  }, [isReading, panelRef]);
}

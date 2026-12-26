import { useEffect, type RefObject } from 'react';

/**
 * Calls `onPress` for a press on the page around the dialog holding `contentRef`. The page is out
 * of reach under it, so that press lands on the dialog itself, outside its box, and presses nothing
 * else. Not the one that opened it, which may still be on its way as this starts to listen.
 */
export function usePressOutside(
  contentRef: RefObject<HTMLElement | null>,
  onPress: () => void,
): void {
  useEffect(() => {
    const listensFrom = performance.now();
    const handleClick = (event: MouseEvent) => {
      const dialog = contentRef.current?.closest('dialog');
      if (!dialog || event.target !== dialog || event.timeStamp < listensFrom) return;
      const box = dialog.getBoundingClientRect();
      const isInside =
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom;
      if (!isInside) onPress();
    };
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, [contentRef, onPress]);
}

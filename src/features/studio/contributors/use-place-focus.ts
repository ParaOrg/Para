import { useLayoutEffect, type RefObject } from 'react';

import { noop } from '@/shared/utils/noop';

/**
 * Gives the focus back as a place closes with the focus in it: to the place on the strip, or, with
 * the strip gone, to what `orElse` finds.
 */
export function usePlaceFocus(
  ref: RefObject<HTMLElement | null>,
  key: string,
  orElse: () => void = noop,
): void {
  useLayoutEffect(() => {
    const el = ref.current;
    return () => {
      if (!el?.contains(document.activeElement)) return;
      // Once the page is up to date: another card, or the Playground, may take the focus first.
      queueMicrotask(() => {
        if (document.activeElement !== document.body) return;
        const mark = document.querySelector<HTMLElement>(`[data-mark="${key}"]`);
        if (mark) mark.focus({ preventScroll: true });
        else orElse();
      });
    };
  }, [ref, key, orElse]);
}

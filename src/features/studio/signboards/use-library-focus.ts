import { useEffect, type RefObject } from 'react';

import type { OpenLibrary } from './use-signboard-library';

/**
 * The library closed, the focus goes back to what opened it. Within it each screen takes the focus
 * itself: a signboard's panel (ReadingSheet), and the window, on the card last opened.
 */
export function useLibraryFocus(
  panel: RefObject<HTMLElement | null>,
  openedFrom: OpenLibrary['openedFrom'],
): void {
  useEffect(() => {
    const own = panel.current;
    return () => {
      const now = document.activeElement;
      const isOurs = now === null || now === document.body || own?.contains(now);
      if (isOurs) openedFrom.find((el) => el.isConnected)?.focus({ preventScroll: true });
    };
  }, [panel, openedFrom]);
}

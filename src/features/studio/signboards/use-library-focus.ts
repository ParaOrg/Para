import { useEffect, useRef, type RefObject } from 'react';

import { LIBRARY_ROW } from './library-row';
import type { LibraryScreen } from './use-signboard-library';

/**
 * The keyboard's place as the library's screens change: a screen opened takes the focus itself;
 * gone back from a signboard, its row in the list does; and the library closed, what opened it.
 */
export function useLibraryFocus(panel: RefObject<HTMLElement | null>, screen: LibraryScreen): void {
  const last = useRef<LibraryScreen | null>(null);
  useEffect(() => {
    const left = last.current;
    last.current = screen;
    const row =
      screen.name === 'list' && left?.name === 'signboard'
        ? panel.current?.querySelector<HTMLElement>(
            `[${LIBRARY_ROW}="${CSS.escape(left.signboardId)}"]`,
          )
        : null;
    (row ?? panel.current)?.focus({ preventScroll: row == null });
  }, [panel, screen]);

  useEffect(() => {
    const own = panel.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      const now = document.activeElement;
      const isOurs = now === null || now === document.body || own?.contains(now);
      if (isOurs && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [panel]);
}

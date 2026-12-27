import { useLayoutEffect, useRef, type RefObject } from 'react';

const SHEET = '[data-floats], [data-fold-host]';
/** What opens a sheet once it is no longer small: a BottomSheet's handle, or a grip. */
const HANDLE = '[data-testid="dock-handle"], [data-sheet-grip]';
/** Focused after a finger's press, one of these would bring the phone's keyboard up. */
const TYPED_IN = 'input, textarea';

/**
 * Keeps the keyboard's place as a sheet is made small and opened: from what the bar hides to the
 * bar's arrow, and from the arrow back to where it was, or to the sheet's handle.
 */
export function useSmallFocus(arrowRef: RefObject<HTMLButtonElement | null>, isSmall: boolean) {
  const cameFrom = useRef<HTMLElement | null>(null);
  const isByKeyboard = useRef(false);
  const wasSmall = useRef(isSmall);
  useLayoutEffect(() => {
    if (wasSmall.current === isSmall) return;
    wasSmall.current = isSmall;
    const arrow = arrowRef.current;
    const sheet = arrow?.closest(SHEET);
    const focused = document.activeElement;
    if (!arrow || !sheet || !(focused instanceof HTMLElement)) return;
    if (isSmall) {
      cameFrom.current = null;
      // One kept behind what the sheet shows has a bar too, which is not on the page.
      if (!arrow.checkVisibility() || !sheet.contains(focused) || !focused.closest('[inert]'))
        return;
      cameFrom.current = focused;
      arrow.focus({ preventScroll: true });
      return;
    }
    if (focused !== arrow) return;
    const back = cameFrom.current;
    const isBackThere = !!back?.isConnected && (isByKeyboard.current || !back.matches(TYPED_IN));
    isByKeyboard.current = false;
    (isBackThere ? back : sheet.querySelector<HTMLElement>(HANDLE))?.focus({ preventScroll: true });
  }, [arrowRef, isSmall]);
  /** The arrow pressed: whether by a key, which sends a click with no pointer. */
  return (event: { detail: number }) => {
    isByKeyboard.current = event.detail === 0;
  };
}

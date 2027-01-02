import { useLayoutEffect, useRef, type RefObject } from 'react';

import { prefersReducedMotion } from '@/shared/utils/motion';

import { HANDLE, drawNearTop, markAtTop, nearTop } from './sheet-at-top';
import { SHEET_MOVED } from './sheet-moved';

/**
 * Keeps a sheet's handle and top in step with how near the screen's top it stands (sheet-at-top.ts),
 * under a finger and through every glide: looked at as the page hears it placed (tellSheetMoved),
 * then a frame at a time off the sheet itself until it has come to rest. `canReach` says whether its
 * highest is the top now: a short card's is not, nor one that floats. Drawn afresh as `isReaching` or
 * `isHidden` changes. Call it after what starts the sheet's glides: it reads where the sheet stands,
 * which settles any style not yet drawn.
 */
export function useSheetAtTop(
  sheet: RefObject<HTMLElement | null>,
  canReach: () => boolean,
  isReaching: boolean,
  isHidden = false,
): void {
  const drawRef = useRef<() => void>(() => undefined);
  const reachRef = useRef(canReach);
  useLayoutEffect(() => {
    reachRef.current = canReach;
  });

  useLayoutEffect(() => {
    const own = sheet.current;
    if (!own) return;
    const host = own.closest<HTMLElement>('[data-dock-host]');
    let frame = 0;
    let lastTop = NaN;
    const look = () => {
      frame ||= requestAnimationFrame(draw);
    };
    const draw = () => {
      cancelAnimationFrame(frame); // Called outside a frame too: one loop, never two.
      frame = 0;
      const isShown = !own.hidden;
      const top =
        own.getBoundingClientRect().top - (own.offsetParent?.getBoundingClientRect().top ?? 0);
      const near = isShown && reachRef.current() ? nearTop(top, prefersReducedMotion()) : 0;
      drawNearTop(own, near);
      markAtTop(own, near === 1, host);
      const isMoving = isShown && (top !== lastTop || own.getAnimations().length > 0);
      lastTop = top;
      if (isMoving) look();
    };
    drawRef.current = draw;
    const bound = new AbortController();
    host?.addEventListener(SHEET_MOVED, look, { signal: bound.signal });
    // A phone turned makes a sheet float, and the keyboard on the handle draws it.
    const resized = new ResizeObserver(() => draw());
    resized.observe(own);
    const handle = own.querySelector(HANDLE);
    if (handle) resized.observe(handle);
    return () => {
      bound.abort();
      resized.disconnect();
      cancelAnimationFrame(frame);
      markAtTop(own, false, host);
    };
  }, [sheet]);

  // Drawn before the paint as it comes, so a sheet that opens at the top never shows its handle first.
  useLayoutEffect(() => {
    drawRef.current();
  }, [isReaching, isHidden]);
}

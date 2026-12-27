import { useRef, type MouseEvent, type PointerEvent } from 'react';

import { restAfterPull, type SheetRest } from './sheet-rests';
import type { SmallSheet } from './small-sheet';

interface SheetPullOptions extends Pick<SmallSheet, 'had' | 'rest' | 'onRest'> {
  hasFull: boolean;
  /** Where a press alone takes it. */
  pressed: SheetRest;
}

/**
 * What a phone's sheet is taken by, its handle or its small bar: pulled up or down it goes to the
 * height in that direction, and a press alone, by the keyboard too, takes it to `pressed`.
 */
export function useSheetPull({ had, rest, onRest, hasFull, pressed }: SheetPullOptions) {
  const from = useRef<number | null>(null);
  const wasPulled = useRef(false);
  return {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      from.current = event.clientY;
      wasPulled.current = false;
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => {
      const movedPx = from.current === null ? 0 : event.clientY - from.current;
      from.current = null;
      const sheet = event.currentTarget.closest<HTMLElement>('[data-fold-host]');
      const next = restAfterPull({
        from: rest,
        had,
        hasFull,
        movedPx,
        shownPx: sheet?.offsetHeight ?? 0,
        mapPx: sheet?.offsetParent?.clientHeight ?? 0,
      });
      wasPulled.current = next !== rest;
      if (wasPulled.current) onRest(next);
    },
    // A pull ends in no click under a finger, and in one under a mouse.
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      if (!wasPulled.current || event.detail === 0) onRest(pressed);
      wasPulled.current = false;
    },
  };
}

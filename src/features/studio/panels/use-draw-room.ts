import { useLayoutEffect, type RefObject } from 'react';

import { FOOT_ROOM, PANEL_ROOM } from '../common/draw-room';

/** Which side of the map something stands over: its left, a phone's foot, or neither. */
export type RoomSide = 'left' | 'foot' | null;

/**
 * Says on the page how much of the map `ref` stands over (draw-room.ts), as its size changes. A
 * panel folded away still says it takes nothing, so that a camera does not make room for it.
 */
export function useDrawRoom(ref: RefObject<HTMLElement | null>, side: RoomSide): void {
  useLayoutEffect(() => {
    const el = ref.current;
    const host = el?.closest<HTMLElement>('[data-draw-host]');
    if (!el || !host || !side) return;
    const name = side === 'left' ? PANEL_ROOM : FOOT_ROOM;
    const measure = () => {
      const isShown = el.offsetWidth > 0;
      const px = side === 'left' ? el.offsetLeft + el.offsetWidth : el.offsetHeight;
      host.style.setProperty(name, `${isShown ? px : 0}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      host.style.removeProperty(name);
    };
  }, [ref, side]);
}

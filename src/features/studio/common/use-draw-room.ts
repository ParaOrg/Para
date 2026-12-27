import { useLayoutEffect, type RefObject } from 'react';

import { FOOT_ROOM, PANEL_ROOM } from './draw-room';

/** Which side of the map something stands over: its left, a phone's foot, or neither. */
export type RoomSide = 'left' | 'foot' | null;

/** What stands along each host's foot and how tall it is, for the tallest to say how much is taken. */
const feetOf = new WeakMap<HTMLElement, Map<HTMLElement, number>>();

/** `el` is `px` tall along the host's foot, or (null) no longer there. */
function sayFoot(host: HTMLElement, el: HTMLElement, px: number | null): void {
  const feet = feetOf.get(host) ?? new Map<HTMLElement, number>();
  feetOf.set(host, feet);
  if (px === null) feet.delete(el);
  else feet.set(el, px);
  if (feet.size === 0) host.style.removeProperty(FOOT_ROOM);
  else host.style.setProperty(FOOT_ROOM, `${Math.max(...feet.values())}px`);
}

/** `el` reaches `px` over the host from its left, or (null) is no longer there. */
function sayPanel(host: HTMLElement, _el: HTMLElement, px: number | null): void {
  if (px === null) host.style.removeProperty(PANEL_ROOM);
  else host.style.setProperty(PANEL_ROOM, `${px}px`);
}

/**
 * Says on the page how much of the map `ref` stands over (draw-room.ts), as its size changes. A
 * panel folded away still says it takes nothing, so that a camera does not make room for it.
 */
export function useDrawRoom(ref: RefObject<HTMLElement | null>, side: RoomSide): void {
  useLayoutEffect(() => {
    const el = ref.current;
    const host = el?.closest<HTMLElement>('[data-draw-host]');
    if (!el || !host || !side) return;
    const say = side === 'left' ? sayPanel : sayFoot;
    const measure = () => {
      const isShown = el.offsetWidth > 0;
      const px = side === 'left' ? el.offsetLeft + el.offsetWidth : el.offsetHeight;
      say(host, el, isShown ? px : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      say(host, el, null);
    };
  }, [ref, side]);
}

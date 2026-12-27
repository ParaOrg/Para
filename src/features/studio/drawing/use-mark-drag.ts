import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useEffectEvent, useState, type RefObject } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { DRAG_PX } from './draw-context';

/** A finger is never still: it must move this far to drag, a mouse DRAG_PX. */
const FINGER_DRAG_PX = 6;

interface MarkDrag {
  /** Where the mark stands. */
  at: LngLat;
  /** A drag has begun, or is over. */
  onHold: (isHeld: boolean) => void;
  onDrop: (at: LngLat) => void;
}

/** A press on the mark: where, where the mark was then, and whether it has become a drag. */
interface Press {
  pointerId: number;
  from: { x: number; y: number };
  mark: { x: number; y: number };
  isDragging: boolean;
}

/**
 * A mark on the map moved by a mouse or a finger. Hands back where a drag has it now, null with
 * none: the mark itself is moved only by the drop, so a drag that is lost (the window left, a
 * button let go outside it, a second finger down) leaves it where it began. Bound natively on the
 * mark's `button`, so what it answers never reaches the map, which would pan, or take a right-click
 * for the corner beneath.
 */
export function useMarkDrag(
  map: MapLibreMap,
  button: RefObject<HTMLButtonElement | null>,
  { at, onHold, onDrop }: MarkDrag,
): LngLat | null {
  const [dragAt, setDragAt] = useState<LngLat | null>(null);
  const markPixel = useEffectEvent(() => map.project(at));
  const hold = useEffectEvent(onHold);
  const drop = useEffectEvent(onDrop);

  useEffect(() => {
    const el = button.current;
    if (!el) return;
    let press: Press | null = null;
    const spotOf = ({ from, mark }: Press, e: PointerEvent): LngLat => {
      const spot = map.unproject([mark.x + e.clientX - from.x, mark.y + e.clientY - from.y]);
      return [spot.lng, spot.lat];
    };
    const letGo = () => {
      const isDragging = press?.isDragging ?? false;
      press = null;
      if (!isDragging) return false;
      setDragAt(null);
      hold(false);
      return true;
    };
    const handleDown = (e: PointerEvent) => {
      if (press || e.button !== 0) return;
      // Safari gives a pressed button no focus, and the arrow keys move the one with it.
      el.focus({ preventScroll: true });
      el.setPointerCapture(e.pointerId);
      const from = { x: e.clientX, y: e.clientY };
      press = { pointerId: e.pointerId, from, mark: markPixel(), isDragging: false };
    };
    const handleMove = (e: PointerEvent) => {
      if (press?.pointerId !== e.pointerId) return;
      if (e.buttons === 0) {
        letGo();
        return;
      }
      if (!press.isDragging) {
        const moved = Math.hypot(e.clientX - press.from.x, e.clientY - press.from.y);
        if (moved < (e.pointerType === 'mouse' ? DRAG_PX : FINGER_DRAG_PX)) return;
        press.isDragging = true;
        hold(true);
      }
      setDragAt(spotOf(press, e));
    };
    const handleUp = (e: PointerEvent) => {
      if (press?.pointerId !== e.pointerId) return;
      const spot = spotOf(press, e);
      if (letGo()) drop(spot);
    };
    // The browser took the press back: the mark stays where it was.
    const handleCancel = (e: PointerEvent) => {
      if (press?.pointerId === e.pointerId) letGo();
    };
    // Another finger's press may take hold of the drawing, and let Undo back on as it ends.
    const handleOther = (e: PointerEvent) => {
      if (press && press.pointerId !== e.pointerId) letGo();
    };
    const handleLeave = () => letGo();
    const handleContext = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    el.addEventListener('pointerdown', handleDown);
    el.addEventListener('pointermove', handleMove);
    el.addEventListener('pointerup', handleUp);
    el.addEventListener('pointercancel', handleCancel);
    el.addEventListener('contextmenu', handleContext);
    window.addEventListener('blur', handleLeave);
    window.addEventListener('pointerdown', handleOther, true);
    return () => {
      el.removeEventListener('pointerdown', handleDown);
      el.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerup', handleUp);
      el.removeEventListener('pointercancel', handleCancel);
      el.removeEventListener('contextmenu', handleContext);
      window.removeEventListener('blur', handleLeave);
      window.removeEventListener('pointerdown', handleOther, true);
      letGo();
    };
  }, [map, button]);

  return dragAt;
}

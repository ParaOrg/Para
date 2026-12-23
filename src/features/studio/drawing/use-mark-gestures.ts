import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useEffectEvent, useState, type RefObject } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { DRAG_PX } from './draw-context';

/** A finger is never still: it must move this far to drag, a mouse DRAG_PX. */
const FINGER_DRAG_PX = 6;

/** An arrow key's step in metres, and with Shift held. */
const STEP_M = 1;
const LONG_STEP_M = 10;

const ARROWS: Partial<Record<string, readonly [east: number, north: number]>> = {
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

interface MarkGestures {
  /** Where the mark stands. */
  at: LngLat;
  /** A drag has begun, or is over. */
  onHold: (isHeld: boolean) => void;
  onDrop: (at: LngLat) => void;
  /** An arrow key, in metres; `isRepeat` while it is held down. */
  onStep: (east: number, north: number, isRepeat: boolean) => void;
  onDelete: () => void;
}

/** A press on the mark: where, where the mark was then, and whether it has become a drag. */
interface Press {
  pointerId: number;
  from: { x: number; y: number };
  mark: { x: number; y: number };
  isDragging: boolean;
}

/**
 * A mark on the map moved by a mouse, a finger or the arrow keys, and deleted by Delete or
 * Backspace. Hands back where a drag has it now, null with none: the mark itself is moved only by
 * the drop. Bound natively on the mark's `button`, so what it answers never reaches the map,
 * which would pan.
 */
export function useMarkGestures(
  map: MapLibreMap,
  button: RefObject<HTMLButtonElement | null>,
  { at, onHold, onDrop, onStep, onDelete }: MarkGestures,
): LngLat | null {
  const [dragAt, setDragAt] = useState<LngLat | null>(null);
  const markPixel = useEffectEvent(() => map.project(at));
  const hold = useEffectEvent(onHold);
  const drop = useEffectEvent(onDrop);
  const handleKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const arrow = ARROWS[e.key];
    const isDelete = e.key === 'Delete' || e.key === 'Backspace';
    if (!arrow && !isDelete) return;
    e.preventDefault();
    e.stopPropagation();
    const metres = e.shiftKey ? LONG_STEP_M : STEP_M;
    if (arrow) onStep(arrow[0] * metres, arrow[1] * metres, e.repeat);
    else if (!e.repeat) onDelete();
  });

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
    const keyDown = (e: KeyboardEvent) => handleKeyDown(e);
    el.addEventListener('pointerdown', handleDown);
    el.addEventListener('pointermove', handleMove);
    el.addEventListener('pointerup', handleUp);
    el.addEventListener('pointercancel', handleCancel);
    el.addEventListener('keydown', keyDown);
    return () => {
      el.removeEventListener('pointerdown', handleDown);
      el.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerup', handleUp);
      el.removeEventListener('pointercancel', handleCancel);
      el.removeEventListener('keydown', keyDown);
      letGo();
    };
  }, [map, button]);

  return dragAt;
}

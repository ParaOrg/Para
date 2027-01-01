import { useEffect, useRef, type RefObject } from 'react';

import { CARRY_SPEED, glideTo, type Glide, type ListCoast } from './sheet-coast';
import type { SheetHeights, Snap } from './sheet-gesture';
import { useListCoast } from './use-list-coast';
import { useSheetGlide } from './use-sheet-glide';

interface SheetReleaseOptions {
  sheet: RefObject<HTMLDivElement | null>;
  body: RefObject<HTMLDivElement | null>;
  setSnap: (snap: Snap) => void;
  onClose: () => void;
  /** The component's `dragging`: on while a finger or a mouse has the sheet. */
  setDragging: (dragging: boolean) => void;
  /** Writes the sheet's position at rest at `snap`, as its next render will. */
  rest: (snap: Snap) => void;
  /** False: a pull down that would close it rests it at Low. */
  closesOnPull: boolean;
  /** The two ends of the sheet on a map `h` tall. */
  heightsOf: (h: number) => SheetHeights;
}

/**
 * How a sheet a finger held is let go. `settle` starts its glide at once, on the sheet itself
 * (`rest`), and renders its new height two frames later: what the page does for that height
 * (data-snap, the cards, the camera) then never holds the glide's first frames, which a phone
 * shows as the sheet stopping as the finger lifts. A list coast carried on from a throw starts
 * with it. A sheet nobody held (a tap, a key, a wheel) renders at once. `touched` lands what is
 * still owed and stops the list's coast, as a finger comes down, and says where the sheet is going.
 * `carryDown` takes the sheet down from full at the speed its list reached its top (CARRY_SPEED).
 */
export function useSheetRelease({
  sheet,
  body,
  setSnap,
  onClose,
  setDragging,
  rest,
  closesOnPull,
  heightsOf,
}: SheetReleaseOptions) {
  const glider = useSheetGlide(sheet);
  const list = useListCoast(body);
  const isHeld = useRef(false);
  const owed = useRef<{ to: Snap | 'close'; commit: () => void } | null>(null);
  const frame = useRef<number | null>(null);
  // Unmounted before it renders, a let-go sheet owes nothing: the next sheet's height is its own.
  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      owed.current = null;
    },
    [],
  );
  /** Renders what a let-go sheet still owes, now: the height it is gliding to, or null. */
  const payOwed = (): Snap | null => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    const pay = owed.current;
    owed.current = null;
    pay?.commit();
    return pay && pay.to !== 'close' ? pay.to : null;
  };
  const hold = () => {
    isHeld.current = true;
    setDragging(true);
  };
  const settle = (
    next: Snap | 'close',
    glide: Glide | null = null,
    coast: ListCoast | null = null,
  ) => {
    payOwed();
    const at = next === 'close' && !closesOnPull ? 'low' : next;
    const wasHeld = isHeld.current;
    isHeld.current = false;
    const commit = () => {
      setDragging(false);
      if (at === 'close') onClose();
      else setSnap(at);
    };
    glider.glide(glide);
    if (at === 'close' || !wasHeld) {
      commit();
      return;
    }
    rest(at);
    owed.current = { to: at, commit };
    frame.current = requestAnimationFrame(() => {
      frame.current = requestAnimationFrame(payOwed);
    });
    // Last: with less motion asked for it may reach its top, and carry the sheet down, at once.
    if (coast) list.run(coast, carryDown);
  };
  const touched = (): Snap | null => {
    list.stop();
    return payOwed();
  };
  const carryDown = (speed: number) => {
    const h = sheet.current?.offsetHeight ?? 0;
    if (speed < CARRY_SPEED || h === 0) return;
    // At full as it is, or as it is about to be drawn: moved by anything else since, it stays.
    if ((touched() ?? sheet.current?.dataset.snap) !== 'full') return;
    hold();
    const heights = heightsOf(h);
    const out = glideTo(heights.full, -speed, heights, h);
    settle(out.to, out.glide);
  };
  return { glider, hold, settle, touched, carryDown };
}

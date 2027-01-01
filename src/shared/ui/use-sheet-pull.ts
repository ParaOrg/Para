import { useLayoutEffect, type RefObject } from 'react';

import { followFling } from './list-fling';
import { DRAG_PX, follow, shownAt, type SheetHeights, type Snap } from './sheet-gesture';
import { stepOnWheel } from './sheet-wheel';

/** What the pull reads of the sheet as it is now, written as each render commits. */
export interface SheetNow {
  snap: Snap;
  heightsOf: (h: number) => SheetHeights;
  /** Rests the sheet at `next`, as a tap or a key does. */
  settle: (next: Snap | 'close') => void;
  /** A drag let go: where its momentum carries the sheet, and the list's own coast after. */
  throwTo: (
    track: ReturnType<typeof follow>,
    now: number,
    at?: number,
    isListDriven?: boolean,
  ) => void;
  /** The list reached its top at `speed` px/ms, no finger on it: the sheet takes it down from full. */
  carryDown: (speed: number) => void;
  /** A finger or a mouse drags the sheet itself (useSheetGestures): the pull leaves it be. */
  isDragged: () => boolean;
  /** A finger on the sheet: a glide still to land lands first, and a list's coast stops. */
  touched: () => Snap | null;
}

interface SheetPullOptions {
  sheet: RefObject<HTMLDivElement | null>;
  body: RefObject<HTMLDivElement | null>;
  now: RefObject<SheetNow>;
  docked: () => boolean;
  /** A finger has the sheet: the glide is off. */
  hold: () => void;
  /** Writes the sheet's position for `shown` px on show. */
  show: (shown: number) => void;
}

/**
 * At full height, the pull down from the list's top: touch events, as the browser takes a scroll
 * and cancels the pointer, but a non-passive touchmove can still be claimed. One gesture: a list
 * scrolled up to its top under the finger, or flung there (followFling), hands on to the sheet,
 * which then goes down with it; pulled back above where it took hold, the list scrolls again. The
 * wheel's push is bound beside it (stepOnWheel).
 */
export function useSheetPull({
  sheet: own,
  body: bodyRef,
  now,
  docked,
  hold,
  show,
}: SheetPullOptions) {
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const sheet = own.current;
    if (!body || !sheet) return;
    let pull: {
      downY: number; // Where the finger came down.
      startY: number; // Where it last was while the list had it: the sheet takes hold from there.
      t: number;
      track: ReturnType<typeof follow> | null;
      // Whether this gesture scrolls the list itself (it claimed the touch), or the browser does.
      isOwned: boolean;
    } | null = null;

    const bound = new AbortController();
    const on = { signal: bound.signal };
    const fling = followFling(body, bound.signal, (speed) => {
      if (docked()) now.current.carryDown(speed);
    });

    const start = (e: TouchEvent) => {
      now.current.touched();
      fling.touched(e.timeStamp);
      if (
        now.current.isDragged() ||
        now.current.snap !== 'full' ||
        !docked() ||
        e.touches.length !== 1
      )
        return;
      const y = e.touches[0].clientY;
      pull = { downY: y, startY: y, t: e.timeStamp, track: null, isOwned: false };
    };
    const move = (e: TouchEvent) => {
      // Caught on its way to full, the sheet has the finger: not the browser's to scroll with.
      const isCaught = now.current.isDragged() && now.current.snap === 'full';
      if (isCaught && e.cancelable) e.preventDefault();
      if (!pull) return;
      const y = e.touches[0].clientY;
      if (!pull.track) {
        fling.moved(y - pull.downY);
        // The list scrolls until it is at its top and the finger goes on down: held from there.
        if (body.scrollTop > 0 || y < pull.startY) {
          pull.startY = y;
          pull.t = e.timeStamp;
          return;
        }
        // Down at the top there is nothing to scroll: claimed from the first move, so the browser
        // does not take it for its own scroll before the sheet takes hold.
        if (e.cancelable) e.preventDefault();
        if (y - pull.startY <= DRAG_PX / 3) return;
        const h = sheet.offsetHeight;
        const heights = now.current.heightsOf(h);
        // From where the finger is now, so the sheet does not jump to catch up with it; its last
        // move counted, so a quick swipe's speed is known from the start.
        const from = shownAt('full', h, heights) + y - pull.startY;
        pull.track = follow(pull.startY, pull.t, from, h, heights);
        pull.isOwned = e.cancelable;
        hold();
      }
      if (e.cancelable) e.preventDefault();
      show(pull.track.move(y, e.timeStamp));
      // Pulled back above where it took hold: the list scrolls under the finger, the sheet at full.
      if (pull.isOwned) body.scrollTop = pull.track.beyond(y);
    };
    const end = (e: TouchEvent) => {
      const track = pull?.track;
      const isOwned = !!pull?.isOwned;
      pull = null;
      // Pulled back up past full, with the browser scrolling the list: the fling is the list's.
      const isListsOwn = !isOwned && body.scrollTop > 0 && !!track && track.beyond() > 0;
      if (track && isListsOwn) now.current.settle('full');
      if (!track || isListsOwn) {
        if (e.touches.length === 0) fling.lifted(e.timeStamp);
      } else now.current.throwTo(track, e.timeStamp, undefined, isOwned);
    };
    body.addEventListener('touchstart', start, { ...on, passive: true });
    body.addEventListener('touchmove', move, { ...on, passive: false });
    body.addEventListener('touchend', end, on);
    body.addEventListener('touchcancel', end, on);
    stepOnWheel(sheet, body, { now, docked, signal: bound.signal });
    return () => bound.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bound once; what changes is read through `now`
  }, []);
}

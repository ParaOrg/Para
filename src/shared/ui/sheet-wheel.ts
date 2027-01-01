import { DRAG_PX, stepFrom, type SheetHeights, type Snap } from './sheet-gesture';

interface WheelOptions {
  /** The sheet as it is now: its snap, its ends on a map `h` tall, and the way to rest it. */
  now: {
    readonly current: {
      snap: Snap;
      heightsOf: (h: number) => SheetHeights;
      settle: (next: Snap | 'close') => void;
    };
  };
  docked: () => boolean;
  signal: AbortSignal;
}

/**
 * A wheel's deliberate push over the list steps the sheet a third, as a tap on the handle does,
 * never raising it from Low: a push its deltas add up past DRAG_PX, never a scroll's tail.
 */
export function stepOnWheel(
  sheet: HTMLElement,
  body: HTMLElement,
  { now, docked, signal }: WheelOptions,
): void {
  let pushed = 0;
  let lastWheel = 0;
  let scrolledAt = -Infinity;
  const wheel = (e: WheelEvent) => {
    if (!docked()) return;
    if (e.timeStamp - lastWheel > 200) pushed = 0;
    lastWheel = e.timeStamp;
    const at = now.current.snap;
    if ((at === 'full' && body.scrollTop > 0) || e.timeStamp - scrolledAt < 300) {
      scrolledAt = e.timeStamp;
      pushed = 0;
      return;
    }
    pushed += e.deltaY;
    const h = sheet.offsetHeight;
    if (at !== 'low' && pushed < -DRAG_PX) {
      pushed = 0;
      now.current.settle(stepFrom(at, false, h, now.current.heightsOf(h)));
    } else if (at !== 'full' && at !== 'low' && pushed > DRAG_PX) {
      pushed = 0;
      now.current.settle(stepFrom(at, true, h, now.current.heightsOf(h)));
    }
  };
  body.addEventListener('wheel', wheel, { signal, passive: true });
}

import { DRAG_PX } from './sheet-gesture';

/** How far back the list's speed is read as it reaches its top. */
const RECENT_MS = 100;

/** Still this long, a fling is over: what scrolls the list after it is something else's. */
const OVER_MS = 300;

/** A finger still this long before it lifts placed the list, as it places a sheet (follow). */
const PLACED_MS = 80;

interface ListFling {
  /** A finger came down on the list: its own fling, if it makes one, is the next. */
  touched: (now: number) => void;
  /** The finger moved, `dy` px from where it came down. */
  moved: (dy: number) => void;
  /** The finger lifted off a list the browser scrolls: its fling is followed from here. */
  lifted: (now: number) => void;
}

/**
 * The browser's own fling of the list, which no event tells of: followed by the list's scrolls
 * after a finger that swiped it has lifted, until it reaches its top, still moving, and hands
 * `onTop` its speed (px/ms). Only a finger's fling counts: the keyboard, a wheel, a screen reader
 * or the page scrolling the list to its top never do.
 */
export function followFling(
  body: HTMLElement,
  signal: AbortSignal,
  onTop: (speed: number) => void,
): ListFling {
  let places: { top: number; t: number }[] = [];
  let isSwiped = false;
  let isLifted = false;
  /** No fling to follow: it is over, or something else has the list. */
  const forget = () => {
    places = [];
    isSwiped = false;
    isLifted = false;
  };
  /** At the top: the speed is the list's on its way there, its last step cut short by the end. */
  const arrive = (now: number, stillMs: number) => {
    const last = places.findLast((p) => p.top > 0);
    const first = last && places.find((p) => p.top > 0 && last.t - p.t <= RECENT_MS);
    forget();
    if (!first || !last || now - last.t > stillMs) return;
    const end = last === first ? { top: 0, t: now } : last;
    if (end.t > first.t) onTop((first.top - end.top) / (end.t - first.t));
  };
  const scrolled = (e: Event) => {
    const last = places.at(-1);
    if (isLifted && last && e.timeStamp - last.t > OVER_MS) forget();
    else if (isLifted && body.scrollTop <= 0) arrive(e.timeStamp, OVER_MS);
    else places = [...places.slice(-9), { top: body.scrollTop, t: e.timeStamp }];
  };
  body.addEventListener('scroll', scrolled, { signal, passive: true });
  body.addEventListener('wheel', forget, { signal, passive: true });
  window.addEventListener('keydown', forget, { signal });
  return {
    touched: (now) => {
      forget();
      places = [{ top: body.scrollTop, t: now }];
    },
    moved: (dy) => {
      isSwiped ||= Math.abs(dy) > DRAG_PX / 3;
    },
    lifted: (now) => {
      if (!isSwiped) return;
      isLifted = true;
      if (body.scrollTop <= 0) arrive(now, PLACED_MS);
    },
  };
}

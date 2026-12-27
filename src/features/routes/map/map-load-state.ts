/** Nothing drawn by then: the loader's line says the connection seems slow. */
export const SLOW_AFTER_MS = 8_000;

/** Nothing drawn by then: the map couldn't load, and says so with Try again. */
export const FAIL_AFTER_MS = 30_000;

/**
 * Nor called failed before this long since MapView began making the map: on a slow first visit
 * the app's script itself may come after FAIL_AFTER_MS, and its map still gets this long to draw.
 */
export const FAIL_AFTER_MAKING_MS = 15_000;

/**
 * Where the map's opening stands, as the loader and the page show it:
 * - `loading`: nothing drawn yet: the jeepney and "Loading the map…".
 * - `slow`: nothing drawn after SLOW_AFTER_MS: "Still loading — your connection seems slow".
 * - `failed`, `offline`: nothing could load: the failure's words and Try again, in the loader's
 *   place; `offline` while the device says it has no connection.
 * - `drawn`: the routes are drawn (or, on the studio's map, it has loaded): the loader goes.
 * - `drawn-slow`: drawn, but the map's 'load' has still not come when the load clock ran out:
 *   the public map's "Still loading" toast, never a failure.
 * - `loaded`: the map's 'load' came.
 */
export type MapLoadState =
  'loading' | 'slow' | 'failed' | 'offline' | 'drawn' | 'drawn-slow' | 'loaded';

/** What the state is worked out from. */
export interface MapLoadFacts {
  /** Since the loader first showed: the page's first paint, or the map's making in the studio. */
  elapsedMs: number;
  /** Since MapView began making the map: its script running, the style on its way. */
  sinceMakingMs: number;
  /** The loader lifted (framing.ts, loadingLifts): the routes drawn, or the map's 'load'. */
  isDrawn: boolean;
  /** The map's 'load' came. */
  isLoaded: boolean;
  /** The load clock ran out (framing.ts, loadClock): 12 s from the map's style. */
  hasClockRunOut: boolean;
  /** The map's style failed, and the opening's fallback did not take it on (map-errors.ts). */
  hasFailed: boolean;
  /** The browser says it is offline (navigator.onLine). */
  isOffline: boolean;
  /**
   * The slow words' timer fired: their time has come, even if the clock reads a fraction of a
   * millisecond short (a timer's delay is rounded, and the clock jitters).
   */
  isSlowDue: boolean;
  /** The failure's timer fired: its time has come, the same way. */
  isFailDue: boolean;
}

/**
 * The state the loader shows. A map that has drawn its routes is never a failure, however long its
 * basemap's tiles take; one with nothing drawn fails at once when its style fails, or once both
 * FAIL_AFTER_MS and FAIL_AFTER_MAKING_MS have passed. Offline with nothing kept shows as an error
 * while the device is offline.
 */
export function mapLoadState({
  elapsedMs,
  sinceMakingMs,
  isDrawn,
  isLoaded,
  hasClockRunOut,
  hasFailed,
  isOffline,
  isSlowDue,
  isFailDue,
}: MapLoadFacts): MapLoadState {
  if (isLoaded) return 'loaded';
  if (isDrawn) return hasClockRunOut ? 'drawn-slow' : 'drawn';
  const hasTimedOut =
    isFailDue || (elapsedMs >= FAIL_AFTER_MS && sinceMakingMs >= FAIL_AFTER_MAKING_MS);
  if (hasFailed || hasTimedOut) return isOffline ? 'offline' : 'failed';
  return isSlowDue || elapsedMs >= SLOW_AFTER_MS ? 'slow' : 'loading';
}

/** The facts the map's events set: each only ever turns true. */
export type MapLoadEvent = 'isDrawn' | 'isLoaded' | 'hasClockRunOut' | 'hasFailed';

export interface MapLoadFollower {
  /** One of the map's events came. */
  note: (event: MapLoadEvent) => void;
  /** The map is gone: no more states. */
  stop: () => void;
}

/**
 * Follows the map's opening from `startedAt` (performance.now()'s clock), called as MapView
 * begins making the map: `onChange` hears the first state at once, then each change, as the
 * map's events are noted, at SLOW_AFTER_MS and when the failure's time comes.
 */
export function followMapLoad(
  startedAt: number,
  onChange: (state: MapLoadState) => void,
): MapLoadFollower {
  const facts = {
    isDrawn: false,
    isLoaded: false,
    hasClockRunOut: false,
    hasFailed: false,
    isSlowDue: false,
    isFailDue: false,
  };
  const makingAt = performance.now();
  let last: MapLoadState | null = null;
  let isStopped = false;
  const update = () => {
    if (isStopped) return;
    const now = performance.now();
    const state = mapLoadState({
      ...facts,
      elapsedMs: now - startedAt,
      sinceMakingMs: now - makingAt,
      isOffline: !navigator.onLine,
    });
    if (state !== last) onChange((last = state));
  };
  const mark = (fact: keyof typeof facts) => {
    facts[fact] = true;
    update();
  };
  // Each timer marks its time come rather than reading the clock again, which may read it short.
  const elapsedAtMaking = makingAt - startedAt;
  const failIn = Math.max(FAIL_AFTER_MS - elapsedAtMaking, FAIL_AFTER_MAKING_MS);
  const timers = [
    setTimeout(() => mark('isSlowDue'), SLOW_AFTER_MS - elapsedAtMaking),
    setTimeout(() => mark('isFailDue'), failIn),
  ];
  update();
  return {
    note: mark,
    stop: () => {
      isStopped = true;
      timers.forEach(clearTimeout);
    },
  };
}

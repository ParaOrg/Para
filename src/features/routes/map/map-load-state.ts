/** Nothing drawn by then: the loader's line says the connection seems slow. */
export const SLOW_AFTER_MS = 8_000;

/** Nothing drawn by then: the map couldn't load, and says so with Try again. */
export const FAIL_AFTER_MS = 30_000;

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
  /** The loader lifted (framing.ts, loadingLifts): the routes drawn, or the map's 'load'. */
  isDrawn: boolean;
  /** The map's 'load' came. */
  isLoaded: boolean;
  /** The load clock ran out (framing.ts, loadClock): 12 s from the map's style. */
  hasClockRunOut: boolean;
  /** An error before anything drew, which the opening's fallback did not take (map-errors.ts). */
  hasFailed: boolean;
  /** The browser says it is offline (navigator.onLine). */
  isOffline: boolean;
}

/**
 * The state the loader shows. A map that has drawn its routes is never a failure, however long its
 * basemap's tiles take; one with nothing drawn fails at once on a real error, or after
 * FAIL_AFTER_MS. Offline with nothing kept shows as an error while the device is offline.
 */
export function mapLoadState({
  elapsedMs,
  isDrawn,
  isLoaded,
  hasClockRunOut,
  hasFailed,
  isOffline,
}: MapLoadFacts): MapLoadState {
  if (isLoaded) return 'loaded';
  if (isDrawn) return hasClockRunOut ? 'drawn-slow' : 'drawn';
  if (hasFailed || elapsedMs >= FAIL_AFTER_MS) return isOffline ? 'offline' : 'failed';
  return elapsedMs >= SLOW_AFTER_MS ? 'slow' : 'loading';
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
 * Follows the map's opening from `startedAt` (performance.now()'s clock): `onChange` hears the
 * first state at once, then each change, as the map's events are noted and at SLOW_AFTER_MS and
 * FAIL_AFTER_MS.
 */
export function followMapLoad(
  startedAt: number,
  onChange: (state: MapLoadState) => void,
): MapLoadFollower {
  const facts = { isDrawn: false, isLoaded: false, hasClockRunOut: false, hasFailed: false };
  let last: MapLoadState | null = null;
  let isStopped = false;
  const update = () => {
    if (isStopped) return;
    const elapsedMs = performance.now() - startedAt;
    const state = mapLoadState({ ...facts, elapsedMs, isOffline: !navigator.onLine });
    if (state !== last) onChange((last = state));
  };
  const timers = [SLOW_AFTER_MS, FAIL_AFTER_MS].map((ms) =>
    setTimeout(update, ms - (performance.now() - startedAt)),
  );
  update();
  return {
    note: (event) => {
      facts[event] = true;
      update();
    },
    stop: () => {
      isStopped = true;
      timers.forEach(clearTimeout);
    },
  };
}

import { afterOpeningIdle } from '@/features/routes/map/opening-idle';

/** How long a first visit waits for the map's opening, at most: a map that never goes idle. */
export const FIRST_SCREEN_WAIT_MS = 60_000;

/**
 * Runs `then` (the offline worker's registration, pwa.ts) at once on a return visit, and on a
 * first visit once the map's opening has gone idle (opening-idle.ts), or after
 * FIRST_SCREEN_WAIT_MS if it never does (no WebGL, a map that failed): once either way.
 *
 * On a first visit the worker's install and its precache would otherwise share the link with the
 * opening's tiles, sprite and glyphs, and hold the streets back (.scratch/commuter-load/report.md,
 * fix 3). A commuter who leaves before the map is drawn gets no offline copy until their next
 * visit. A return visit is the worker's already, so it waits for nothing.
 */
export function afterFirstScreen(
  isFirstVisit: boolean,
  then: () => void,
  afterIdle: (then: () => void) => void = afterOpeningIdle,
): void {
  if (!isFirstVisit) {
    then();
    return;
  }
  let hasRun = false;
  const runOnce = () => {
    if (hasRun) return;
    hasRun = true;
    clearTimeout(timer);
    then();
  };
  const timer = setTimeout(runOnce, FIRST_SCREEN_WAIT_MS);
  afterIdle(runOnce);
}

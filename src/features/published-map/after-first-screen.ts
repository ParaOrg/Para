import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { useOpeningDrawn } from '@/features/routes/map/opening-drawn';

/** How long a first visit waits for the map's opening to be drawn, at most. */
export const FIRST_SCREEN_WAIT_MS = 60_000;

/** The first screen drawn: what waits for it runs once, at once if it already has been. */
export function firstScreenSignal() {
  let isDrawn = false;
  const waiting: (() => void)[] = [];
  return {
    mark(): void {
      if (isDrawn) return;
      isDrawn = true;
      for (const then of waiting.splice(0)) then();
    },
    after(then: () => void): void {
      if (isDrawn) then();
      else waiting.push(then);
    },
  };
}

const signal = firstScreenSignal();

/**
 * True from the public map's opening drawn, streets and routes (useOpeningDrawn), when it also
 * marks the page's first screen drawn for afterFirstScreen. What waits for the map rather than
 * cover it as it loads reads it: the install prompt. Kept here, on the public page alone, rather
 * than in MapView, which every page's shared code carries.
 */
export function useFirstScreenDrawn(map: MapLibreMap | null): boolean {
  const isDrawn = useOpeningDrawn(map);
  useEffect(() => {
    if (isDrawn) signal.mark();
  }, [isDrawn]);
  return isDrawn;
}

/**
 * Runs `then` (the offline worker's registration, pwa.ts) at once on a return visit, and on a
 * first visit once the map's first screen is drawn (useFirstScreenDrawn), or after
 * FIRST_SCREEN_WAIT_MS if it never is (a map that failed, no WebGL): once either way.
 *
 * On a first visit the worker's install and its precache would otherwise share the link with the
 * opening's tiles, sprite and glyphs, and hold the streets back (.scratch/commuter-load/report.md,
 * fix 3): about 160 kB on Slow 4G. A commuter who leaves before the map is drawn gets no offline
 * copy until their next visit. A return visit is the worker's already, so it waits for nothing.
 */
export function afterFirstScreen(
  isFirstVisit: boolean,
  then: () => void,
  afterDrawn: (then: () => void) => void = signal.after,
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
  afterDrawn(runOnce);
}

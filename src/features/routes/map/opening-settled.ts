import type { MapLibreMap } from 'maplibre-gl';

import { routesDrawn } from './saved-routes-layers';

/**
 * The public map's opening settled: its first 'idle' with the routes drawn, the opening view
 * drawn, streets and all, with nothing more on its way; or its first 'error', a map that may never
 * go idle (a basemap host out of reach, a tile that failed). An 'idle' before the routes does not
 * count: a map made at the centre while the map file is still on its way is not yet the opening.
 * MapView follows it (settleOnOpening, map-view.tsx) on the map that opens on the routes; the
 * studio's map marks nothing.
 *
 * Work a first visit can leave until then waits for it, so that it does not share a weak signal
 * with the opening's tiles, sprite and glyphs: the offline worker's install and its precache
 * (src/features/published-map/pwa.ts). On Slow 4G those took about 160 kB of the link while the
 * tiles came in (.scratch/commuter-load/report.md, fix 3).
 */
export function openingSettledSignal() {
  let isSettled = false;
  const waiting: (() => void)[] = [];
  return {
    /** The opening has settled: everything waiting runs now, once. */
    mark(): void {
      if (isSettled) return;
      isSettled = true;
      for (const then of waiting.splice(0)) then();
    },
    /** Runs `then` once the opening has settled: at once if it already has. */
    after(then: () => void): void {
      if (isSettled) then();
      else waiting.push(then);
    },
  };
}

const signal = openingSettledSignal();
export const afterOpeningSettled = signal.after;

type SettlingMap = Pick<MapLibreMap, 'on' | 'off' | 'once'> & Parameters<typeof routesDrawn>[0];

/** Marks `mark` (the page's signal) at the map's first 'idle' with the routes drawn, or its first 'error'. */
export function settleOnOpening(map: SettlingMap, mark: () => void = signal.mark): void {
  const handleIdle = () => {
    if (!routesDrawn(map)) return;
    map.off('idle', handleIdle);
    mark();
  };
  map.on('idle', handleIdle);
  map.once('error', () => {
    map.off('idle', handleIdle);
    mark();
  });
}

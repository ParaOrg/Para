import { useEffect, useState } from 'react';

import { retryingImport } from '@/shared/utils/retrying-import';

import type { ContributeLocatorSlot, ContributeMap } from './contribute-map';

/** Fetches the shell's locator, which this feature may not import: asked for with the map. */
export type LoadLocator = () => Promise<ContributeLocatorSlot>;

interface MapCode {
  ContributeMap: typeof ContributeMap;
  locator: ContributeLocatorSlot | undefined;
}

let markSettled: () => void;
const settled = new Promise<void>((resolve) => {
  markSettled = resolve;
});

/** Done once the map's code has come, or could not: what may wait for it can go ahead. */
export function whenMapCodeSettled(): Promise<void> {
  return settled;
}

const loadMap = retryingImport(() => import('./contribute-map'));

async function loadMapCode(loadLocator: LoadLocator | undefined): Promise<MapCode> {
  // Beside the map, for its first style to be drawn dressed (late-dressings.ts). Missed, the map's
  // own loader asks again and says so.
  void import('@/features/routes/map/lazy-dressings').catch(() => undefined);
  try {
    const [map, locator] = await Promise.all([loadMap(), loadLocator?.()]);
    return { ContributeMap: map.ContributeMap, locator };
  } finally {
    markSettled();
  }
}

/**
 * The map's code, MapLibre with it, asked for once `isWanted`: most of what the page weighs, and
 * its first screen needs none of it. Null until it is here. Kept in state rather than drawn through
 * React.lazy, which holds a revealed part back some 300 ms. A fetch that failed throws as the
 * caller renders, for its error boundary; mounted again, it is asked for afresh.
 */
export function useMapCode(isWanted: boolean, loadLocator?: LoadLocator): MapCode | null {
  const [code, setCode] = useState<MapCode | null>(null);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  const isNeeded = isWanted && code === null;

  useEffect(() => {
    if (!isNeeded) return;
    let isGone = false;
    loadMapCode(loadLocator).then(
      (loaded) => {
        if (!isGone) setCode(loaded);
      },
      (error: unknown) => {
        if (!isGone) setFailure({ error });
      },
    );
    return () => {
      isGone = true;
    };
  }, [isNeeded, loadLocator]);

  if (failure) throw failure.error;
  return code;
}

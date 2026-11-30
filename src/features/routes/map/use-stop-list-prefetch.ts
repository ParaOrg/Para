import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { afterIdle } from './warm-programs';
import { prefetchStopList } from '../cards/stop-list';

/**
 * Fetches a trip's stop list's code (StopList) once the map has settled and the browser has a
 * moment, so it is there before anyone opens a trip. A fetch that fails is asked for again as a
 * trip opens.
 */
export function useStopListPrefetch(map: MapLibreMap | null) {
  useEffect(() => {
    if (!map) return;
    return afterIdle(map, () => {
      prefetchStopList().catch((error: unknown) => {
        console.warn('The stop list could not be fetched ahead; a trip asks for it again.', error);
      });
    });
  }, [map]);
}

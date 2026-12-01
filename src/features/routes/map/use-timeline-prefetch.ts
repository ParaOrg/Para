import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { afterIdle } from './warm-programs';
import { prefetchTimeline } from '../cards/timeline-chunk';

/**
 * Fetches a trip's timeline's code (TimelineChunk) once the map has settled and the browser has a
 * moment, after the first screen's tiles, so it is there before anyone opens a trip. A fetch that
 * fails is asked for again as a trip opens.
 */
export function useTimelinePrefetch(map: MapLibreMap | null) {
  useEffect(() => {
    if (!map) return;
    return afterIdle(map, () => {
      prefetchTimeline().catch((error: unknown) => {
        console.warn('The timeline could not be fetched ahead; a trip asks for it again.', error);
      });
    });
  }, [map]);
}

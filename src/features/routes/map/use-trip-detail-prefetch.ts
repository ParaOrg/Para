import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { afterIdle } from './warm-programs';
import { warmTripDetail } from '../cards/trip-detail';

/**
 * Fetches a trip's body (TripDetail) once the map has settled and the browser has a moment,
 * after the first screen's tiles, so it is there before anyone opens a trip. A card opened sooner,
 * which a trip is a tap away from, fetches it at once.
 */
export function useTripDetailPrefetch(map: MapLibreMap | null, isCardOpen: boolean) {
  useEffect(() => {
    if (!map) return;
    if (!isCardOpen) return afterIdle(map, warmTripDetail);
    warmTripDetail();
  }, [map, isCardOpen]);
}

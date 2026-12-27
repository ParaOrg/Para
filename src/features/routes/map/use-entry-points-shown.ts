import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { retryingImport } from '@/shared/utils/retrying-import';

import { ENTRY_POINTS, entrancesFromZoom } from './entry-point-zoom';
import type { Direction } from '../model/direction-schema';
import type { Hotspot } from '../model/hotspots';

// The layer and the signs' pictures: not in the code every page opens with (vite.config.ts).
const loadEntryPointLayer = retryingImport(() => import('./entry-point-layer'));

/**
 * The entrances of the stations among `hotspots` on `map`, those that show with `trip` open or
 * with none (entrancesShown). Their code is fetched the first time the map is close enough for
 * one, and never while no station has any; a failed fetch is tried again at the next zoom. Once
 * drawn, they follow the trip at any zoom, so none of another trip's is there on the way in.
 */
export function useEntryPointsShown(
  map: MapLibreMap | null,
  hotspots: readonly Hotspot[],
  trip: Direction | null,
): void {
  useEffect(() => {
    if (!map) return;
    const hasAny = hotspots.some((hotspot) => hotspot.entryPoints?.length);
    const fromZoom = entrancesFromZoom(trip);
    const isNeeded = () =>
      !!map.getSource(ENTRY_POINTS.source) ||
      (hasAny && fromZoom !== null && map.getZoom() >= fromZoom);
    let isGone = false;
    let isAsking = false;
    const handleZoom = () => {
      if (isAsking || !isNeeded()) return;
      isAsking = true;
      loadEntryPointLayer()
        .then(({ showEntryPoints }) => showEntryPoints(map, hotspots, trip, () => !isGone))
        .then(() => map.off('zoomend', handleZoom))
        .catch((error: unknown) => {
          console.warn(
            "The stations' entrances could not be loaded; the map goes on without them.",
            error,
          );
          isAsking = false;
        });
    };
    map.on('zoomend', handleZoom);
    handleZoom();
    return () => {
      isGone = true;
      map.off('zoomend', handleZoom);
    };
  }, [map, hotspots, trip]);
}

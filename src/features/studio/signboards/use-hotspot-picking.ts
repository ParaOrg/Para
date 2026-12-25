import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import { holdTaps } from '@/features/routes/map/held-taps';
import { tapTargets } from '@/features/routes/map/tap';

/**
 * While the library is open the map's taps open no route and no hotspot, and close nothing: the
 * route's card waits under it.
 */
export function useHeldTaps(map: MapLibreMap | null): void {
  useEffect(() => {
    if (!map) return;
    holdTaps(map, 'dropped');
    return () => holdTaps(map, null);
  }, [map]);
}

/** Hands over the hotspot a tap lands on, with the map's other taps held. */
export function useHotspotPicking(
  map: MapLibreMap | null,
  onPick: (hotspotId: string) => void,
): void {
  const latest = useRef(onPick);
  useEffect(() => {
    latest.current = onPick;
  });
  useEffect(() => {
    if (!map) return;
    const handleClick = (event: MapMouseEvent) => {
      const id = tapTargets(map, event.point, event.originalEvent).hotspotIds.at(0);
      if (id !== undefined) latest.current(id);
    };
    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [map]);
}

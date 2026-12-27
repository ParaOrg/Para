import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { onceStyled } from '@/features/routes/map/on-style';

import { hideOwnRoutes, showOwnRoutes, type HiddenLayers } from './own-routes';

/**
 * Para's own routes on the Contributors map, only while they are asked for: they come back when
 * the map is left. A layer that arrives later, the page opened here, is hidden as it does.
 */
export function useOwnRoutes(map: MapLibreMap | null, isShown: boolean) {
  useEffect(() => {
    if (!map || isShown) return;
    const hidden: HiddenLayers = new Set();
    const hide = () => hideOwnRoutes(map, hidden);
    hide();
    map.on('styledata', hide);
    return () => {
      map.off('styledata', hide);
      onceStyled(map, () => showOwnRoutes(map, hidden));
    };
  }, [map, isShown]);
}

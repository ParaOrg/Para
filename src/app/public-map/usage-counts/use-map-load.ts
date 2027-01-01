import { useState } from 'react';

import type { MapLoadState } from '@/features/routes/map/map-load-state';

import { countMapDrawn } from './usage-counts';

const DRAWN: readonly MapLoadState[] = ['drawn', 'drawn-slow', 'loaded'];

/** Where the map's opening stands (MapView's onLoadStateChange), its drawing counted once. */
export function useMapLoad() {
  const [mapLoad, setMapLoad] = useState<MapLoadState>('loading');
  const handleMapLoad = (state: MapLoadState) => {
    setMapLoad(state);
    if (DRAWN.includes(state)) countMapDrawn();
  };
  return [mapLoad, handleMapLoad] as const;
}

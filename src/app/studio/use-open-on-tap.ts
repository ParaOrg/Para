import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { TRIP_OPENS_AT } from '@/features/routes/cards/card-stack';
import type { RouteCardsState } from '@/features/routes/map/use-route-cards';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

/**
 * On a phone a card opens at about half for whatever is tapped on the map, one pulled down to its
 * small bar too, where the same thing tapped again brings no new card up.
 */
export function useOpenOnTap(
  map: MapLibreMap | null,
  { setIdleSnap, height }: RouteCardsState<DirectionRow, HotspotRow>['cards'],
): void {
  useEffect(() => setIdleSnap(TRIP_OPENS_AT), [setIdleSnap]);
  const { snap, onSnap } = height;
  useEffect(() => {
    if (!map || snap !== 'low') return undefined;
    const open = () => onSnap(TRIP_OPENS_AT);
    map.on('click', open);
    return () => {
      map.off('click', open);
    };
  }, [map, snap, onSnap]);
}

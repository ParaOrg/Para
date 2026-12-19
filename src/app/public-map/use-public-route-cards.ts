import type { MapLibreMap } from 'maplibre-gl';

import { useOthersHidden } from '@/features/routes/map/others-hidden';
import type { RouteCardsOptions } from '@/features/routes/map/route-cards-options';
import { useFromYou } from '@/features/routes/map/use-from-you';
import { useRouteCards } from '@/features/routes/map/use-route-cards';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Direction } from '@/features/routes/model/routes';

/**
 * The route cards as the public map has them (useRouteCards), with a route near's trip from where
 * its list was measured (useFromYou) on their camera, for IdleSheet, and the other routes off the
 * map while a trip is open (useOthersHidden). Called here, not inside useRouteCards, so the studio,
 * which has no Routes near and keeps every route in sight, carries none of it.
 */
export function usePublicRouteCards<V extends Direction, S extends Hotspot>(
  map: MapLibreMap | null,
  saved: ReturnType<typeof useSavedRoutes<V>>,
  hotspots: ReturnType<typeof useSavedHotspots<S>>,
  options: Omit<RouteCardsOptions, 'fromYou'>,
) {
  const fromYou = useFromYou(saved.selected, hotspots.hotspots, hotspots.hotspotsAlong);
  const routeCards = useRouteCards(map, saved, hotspots, { ...options, fromYou });
  useOthersHidden(map, saved.selected?.id ?? null);
  return { ...routeCards, camera: { ...routeCards.camera, fromYou } };
}

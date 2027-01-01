import type { MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { flyTo } from './flight';
import { APP_MOVE } from './map-view';

/** How close a look at a point comes, as a box shown does (useSavedHotspots' show). */
const LOOK_ZOOM = 16;

/**
 * The camera to a point that is not a hotspot: a place search landmark (.scratch/place-search,
 * step 2). As close as a box shown, never farther out than the commuter already was. `offset`:
 * where the point sits from the map's middle, clear of a card.
 */
export function lookAt(
  map: MapLibreMap | null,
  point: LngLat,
  offset: [number, number] = [0, 0],
): void {
  if (!map) return;
  flyTo(map, { center: point, zoom: Math.max(map.getZoom(), LOOK_ZOOM), offset }, APP_MOVE);
}

/** Where the camera is centred, for a list "near the map's centre"; null before the map loads. */
export function centerOf(map: MapLibreMap | null): LngLat | null {
  if (!map) return null;
  const { lng, lat } = map.getCenter();
  return [lng, lat];
}

import type { MapLibreMap } from 'maplibre-gl';

import type { BBox, LngLat } from '@/shared/utils/geo';

import { fitArea } from './area-outline';
import { lookAt } from './look-at';
import { roomForPlace } from './place-room';

/**
 * The camera to a place picked in search, clear of the card about to open over it (PlaceCard). An
 * area or a street is fitted whole; anything else is looked at (lookAt).
 */
export function showPlace(
  map: MapLibreMap | null,
  { point, box }: { point: LngLat; box: BBox | null },
  isFloating: boolean,
): void {
  if (!map) return;
  const { top, bottom, left, right, height } = map.getContainer().getBoundingClientRect();
  const room = roomForPlace({ top, bottom, left, right, height }, isFloating);
  if (box) fitArea(map, box, room.padding);
  else lookAt(map, point, room.offset);
}

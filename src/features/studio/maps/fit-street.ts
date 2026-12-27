import type { MapLibreMap } from 'maplibre-gl';

import { fitArea } from '@/features/routes/map/area-outline';
import type { BBox } from '@/shared/utils/geo';

/** Narrower than this (sm, 40rem) the picked street's card is a sheet at the map's foot. */
const PHONE_BELOW_PX = 640;
/**
 * Little at the sides of a phone: the basemap names its streets from zoom 12, so a long one fitted
 * any farther out could not be drawn (useStreetLine). At the foot, the card's height.
 */
const PHONE_ROOM = { top: 80, right: 24, bottom: 140, left: 24 };

/** The camera to the whole of a street, clear of its card. */
export function fitStreet(map: MapLibreMap | null, box: BBox): void {
  const isPhone = map !== null && map.getContainer().clientWidth < PHONE_BELOW_PX;
  fitArea(map, box, isPhone ? PHONE_ROOM : undefined);
}

import type { MapLibreMap } from 'maplibre-gl';

import { useEntryPointsShown } from '@/features/routes/map/use-entry-points-shown';
import { useFootbridges } from '@/features/routes/map/use-footbridges';
import type { Direction } from '@/features/routes/model/direction-schema';
import type { Hotspot } from '@/features/routes/model/hotspots';

/** What the map adds close in, each fetched when first reached: footbridges and stations' entrances. */
export function useStreetDetail(
  map: MapLibreMap | null,
  hotspots: readonly Hotspot[],
  trip: Direction | null,
): void {
  useFootbridges(map);
  useEntryPointsShown(map, hotspots, trip);
}

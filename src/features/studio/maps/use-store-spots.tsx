import type { MapLibreMap } from 'maplibre-gl';

import { fitArea } from '@/features/routes/map/area-outline';
import { lookAt } from '@/features/routes/map/look-at';
import type { StreetLoaders } from '@/features/routes/search/street-files';
import { useStreets } from '@/features/routes/search/use-streets';
import type { LngLat } from '@/shared/utils/geo';

import { useWithPastedLocation } from './pasted-location-spot';
import { StoreCredit } from './store-credit';
import { useStores, type LoadStores } from './use-stores';
import { useWithStreets } from './use-with-streets';

/**
 * The studio search's spots: Overture's and OpenStreetMap's stores (useStores), OpenStreetMap's
 * named streets (useStreets) and pasted coordinates or links (useWithPastedLocation), after the
 * hotspots and landmarks. Camera-only, as a landmark: a pick moves the camera, fitting a street's
 * whole length, and leaves the search's dot. `askStores` starts reading the stores and the
 * streets' index before the first letter; `statusFor` is the line under a query's results.
 */
export function useStoreSpots(
  map: MapLibreMap | null,
  onMark: (at: LngLat) => void,
  loadStores?: LoadStores,
  loadStreets?: StreetLoaders,
) {
  const stores = useStores(loadStores);
  const streets = useStreets(loadStreets);
  const { attribution } = stores;
  const { spots: withStreets, statusFor } = useWithStreets(
    {
      ...stores.source,
      credit: (listed) =>
        attribution && <StoreCredit sources={stores.sourcesOf(listed)} attribution={attribution} />,
      onPick: (spot) => {
        if (spot.box) fitArea(map, spot.box);
        else lookAt(map, spot.point);
        onMark(spot.point);
      },
    },
    streets,
  );
  const spots = useWithPastedLocation(withStreets);
  return { spots, askStores: withStreets.ask, statusFor };
}

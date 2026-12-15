import type { MapLibreMap } from 'maplibre-gl';

import { lookAt } from '@/features/routes/map/look-at';
import type { LngLat } from '@/shared/utils/geo';

import { useWithPastedLocation } from './pasted-location-spot';
import { StoreCredit } from './store-credit';
import { useStores, type LoadStores } from './use-stores';

/**
 * The studio search's spots: Overture's and OpenStreetMap's stores (useStores) and pasted
 * coordinates or links (useWithPastedLocation), after the hotspots and landmarks. Camera-only, as
 * a landmark: a pick moves the camera and leaves the search's dot. `askStores` starts reading the
 * stores before the first letter.
 */
export function useStoreSpots(
  map: MapLibreMap | null,
  onMark: (at: LngLat) => void,
  loadStores?: LoadStores,
) {
  const stores = useStores(loadStores);
  const { attribution } = stores;
  const spots = useWithPastedLocation({
    ...stores.source,
    credit: (listed) =>
      attribution && <StoreCredit sources={stores.sourcesOf(listed)} attribution={attribution} />,
    onPick: (spot) => {
      lookAt(map, spot.point);
      onMark(spot.point);
    },
  });
  return { spots, askStores: stores.source.ask };
}

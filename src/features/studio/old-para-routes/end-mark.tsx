import type { MapLibreMap } from 'maplibre-gl';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { LngLat } from '@/shared/utils/geo';

interface EndMarkProps {
  map: MapLibreMap;
  at: LngLat;
}

/** A ring on the map where an old Para route with no line ends, to draw to: B's colour, as yet empty. */
export function EndMark({ map, at }: EndMarkProps) {
  const el = useMarkerElement(
    'old-para-end',
    'pointer-events-none size-6 rounded-full border-4 border-orange-10 bg-para-surface-default shadow-large',
  );
  useMapMarker(map, el, at, { anchor: 'center' });
  return null;
}

import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';

import type { LineSpot } from './borrow';
import { MAP_LABEL } from './map-label';
import { formatDistance } from './toolbar-text';

/** How far along its line the spot is where Extend leaves it, beside the spot (Figma, D9). */
export function PickedSpot({ map, spot }: { map: MapLibreMap; spot: LineSpot }) {
  const el = useMarkerElement('extend-spot', 'pointer-events-none');
  useMapMarker(map, el, spot.point, { anchor: 'left', offset: [18, 0] });
  // The strip's hint says it, for a screen reader too.
  return createPortal(
    <span aria-hidden className={MAP_LABEL}>
      {formatDistance(spot.metres)}
    </span>,
    el,
  );
}

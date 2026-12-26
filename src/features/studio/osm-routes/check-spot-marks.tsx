import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { LngLat } from '@/shared/utils/geo';

import { CHECK_SPOT_DOT } from './check-spot-look';
import { numberedSpots, type CheckSpot } from './check-spots';

interface CheckSpotMarksProps {
  map: MapLibreMap;
  spots: CheckSpot[];
}

/**
 * A numbered amber dot on the map at each place to check in a drawing seeded from a route's line
 * (Figma 72:955), the same as its row's in the hint (CheckSpotList).
 */
export function CheckSpotMarks({ map, spots }: CheckSpotMarksProps) {
  return numberedSpots(spots).map((spot) => (
    <CheckSpotMark key={spot.key} map={map} at={spot.at} number={spot.number} />
  ));
}

function CheckSpotMark({ map, at, number }: { map: MapLibreMap; at: LngLat; number: number }) {
  const el = useMarkerElement(
    'osm-check-spot',
    `pointer-events-none shadow-large ${CHECK_SPOT_DOT}`,
  );
  useMapMarker(map, el, at, { anchor: 'center' });
  // The hint's list says each place in words; the dot's number is for the eyes.
  return createPortal(<span aria-hidden>{number}</span>, el);
}

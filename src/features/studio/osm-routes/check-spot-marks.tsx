import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { useMapMarker, useMarkerElement } from '@/features/routes/map/use-map-marker';
import type { LngLat } from '@/shared/utils/geo';

import { numberedSpots, type CheckSpot } from './check-spots';

interface CheckSpotMarksProps {
  map: MapLibreMap;
  spots: CheckSpot[];
}

/**
 * A numbered dark dot on the map at each place to check in a drawing seeded from a route's line
 * (Figma 5134:2776, bg/fill/fill-inverse), the same number as its row in the hint
 * (CheckSpotList), so that on the map red means End and nothing else.
 */
export function CheckSpotMarks({ map, spots }: CheckSpotMarksProps) {
  return numberedSpots(spots).map((spot) => (
    <CheckSpotMark key={spot.key} map={map} at={spot.at} number={spot.number} />
  ));
}

/** 20 across with a white 2 round it, the number Livvic Bold 12/16 in white. */
const DOT =
  'pointer-events-none flex size-5 items-center justify-center rounded-full border-2 border-stroke-light bg-bg-fill-inverse font-sn-pro text-xs/4 font-bold text-content-inverse shadow-large';

function CheckSpotMark({ map, at, number }: { map: MapLibreMap; at: LngLat; number: number }) {
  const el = useMarkerElement('osm-check-spot', DOT);
  useMapMarker(map, el, at, { anchor: 'center' });
  // The hint's list says each place in words; the dot's number is for the eyes.
  return createPortal(<span aria-hidden>{number}</span>, el);
}

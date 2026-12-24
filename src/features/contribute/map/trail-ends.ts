import type { MapLibreMap } from 'maplibre-gl';

import { SHAPE_ONLY } from '@/features/routes/map/round-pin';
import type { LngLat } from '@/shared/utils/geo';

import { END_IMAGE, START_IMAGE } from './trail-pins';

/** Where a recording began and ended; null for an end it has not got. */
export interface TrailEnds {
  startAt: LngLat | null;
  endAt: LngLat | null;
}

/** The ends as points of the trail's source, each naming its pin. */
export function endPoints({ startAt, endAt }: TrailEnds): { at: LngLat; image: string }[] {
  return [
    ...(startAt ? [{ at: startAt, image: START_IMAGE }] : []),
    ...(endAt ? [{ at: endAt, image: END_IMAGE }] : []),
  ];
}

/** Adds the ends' layer over the trail's line: a point of `source` whose kind is `end`. */
export function addTrailEnds(map: MapLibreMap, source: string): void {
  map.addLayer({
    id: 'recording-trail-ends',
    type: 'symbol',
    source,
    filter: ['==', ['get', 'kind'], 'end'],
    layout: {
      'icon-image': ['get', 'image'],
      'icon-allow-overlap': true,
      // Placed with the labels, so none covers it.
      'icon-padding': SHAPE_ONLY,
    },
  });
}

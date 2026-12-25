import type { MapLibreMap } from 'maplibre-gl';

import { SHAPE_ONLY } from '@/features/routes/map/round-pin';
import { LABEL_LAYOUT, LABEL_MIN_ZOOM } from '@/features/routes/map/trail-label-image';
import type { LngLat } from '@/shared/utils/geo';

import { addTrailImage } from './trail-pin-images';
import { FLAG_IMAGE, LABEL_IMAGE } from './trail-pins';

/** A flagged stop: a pin where the contributor marked the place they were. */
export interface TrailMark {
  at: LngLat;
}

/** The place Para knows a flagged stop by; null where it knows none. */
export type PlaceOf = (at: LngLat) => string | null;

export const TRAIL_LABELS = 'recording-trail-labels';

/** The flagged stops as points of the trail's source, each naming its label where its place is known. */
export function markPoints(
  marks: readonly TrailMark[],
  placeOf: PlaceOf | null,
): { at: LngLat; label?: string }[] {
  return marks.map(({ at }) => {
    const place = placeOf?.(at);
    return place ? { at, label: LABEL_IMAGE + place } : { at };
  });
}

/** Gives the map the labels' images, before the points that name them. */
export function addLabelImages(
  map: MapLibreMap,
  marks: readonly TrailMark[],
  placeOf: PlaceOf | null,
): void {
  for (const { label } of markPoints(marks, placeOf)) if (label) addTrailImage(map, label);
}

/**
 * Adds the labels' layer: under each flagged stop, the place it is at, as far as Para knows it. */
export function addTrailLabels(map: MapLibreMap, source: string): void {
  map.addLayer({
    id: TRAIL_LABELS,
    type: 'symbol',
    source,
    minzoom: LABEL_MIN_ZOOM,
    filter: ['has', 'label'],
    layout: { 'icon-image': ['get', 'label'], ...LABEL_LAYOUT },
  });
}

/** Adds the pins' layer: each round pin's middle on the place, always drawn. */
export function addTrailMarks(map: MapLibreMap, source: string): void {
  map.addLayer({
    id: 'recording-trail-marks',
    type: 'symbol',
    source,
    filter: ['==', ['get', 'kind'], 'mark'],
    layout: {
      'icon-image': FLAG_IMAGE,
      'icon-allow-overlap': true,
      // Placed with the labels, so none covers it.
      'icon-padding': SHAPE_ONLY,
    },
  });
}

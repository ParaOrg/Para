import type { GeoJSONSource, MapLibreMap, PointLike } from 'maplibre-gl';

import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import type { LngLat } from '@/shared/utils/geo';

import { HINTOS, LONGEST_FIRST, PLACES, PRESSED_LAYERS } from './pin-layers';

/* The place along an opened recording that is pointed at: a ring round its pin (the studio's Figma, J4). */

const LIT = 'studio-contribution-lit';
/** 40 across with its line, round a pin of 30. */
const LIT_RADIUS_PX = 17;
const LIT_LINE_PX = 3;
/** Ahead of the longest hinto. */
const FIRST = -1e9;

const litData = (at: LngLat | null) => ({
  type: 'FeatureCollection' as const,
  features: at
    ? [
        {
          type: 'Feature' as const,
          properties: {},
          geometry: { type: 'Point' as const, coordinates: [...at] },
        },
      ]
    : [],
});

/** Adds the light, under the recording's pins and lit by none. */
export function addLitPlace(map: MapLibreMap): void {
  map.addSource(LIT, { type: 'geojson', data: litData(null) });
  map.addLayer(
    {
      id: LIT,
      type: 'circle',
      source: LIT,
      paint: {
        'circle-radius': LIT_RADIUS_PX,
        'circle-color': STUDIO_PAINT['Paint/recording-lit-ground'],
        'circle-stroke-color': STUDIO_PAINT['Paint/recording-lit'],
        'circle-stroke-width': LIT_LINE_PX,
        'circle-pitch-alignment': 'viewport',
      },
    },
    map.getLayer(PLACES) ? PLACES : undefined,
  );
}

/** Lights one place, and shows it if it is a hinto that gave way to another. Null lights none. */
export function setLitPlace(map: MapLibreMap, place: { key: string; at: LngLat | null } | null) {
  map.getSource<GeoJSONSource>(LIT)?.setData(litData(place?.at ?? null));
  if (!map.getLayer(HINTOS)) return;
  map.setLayoutProperty(
    HINTOS,
    'symbol-sort-key',
    place ? ['case', ['==', ['get', 'key'], place.key], FIRST, LONGEST_FIRST] : LONGEST_FIRST,
  );
}

export function removeLitPlace(map: MapLibreMap): void {
  if (map.getLayer(LIT)) map.removeLayer(LIT);
  if (map.getSource(LIT)) map.removeSource(LIT);
}

/** The key of what a press at `point` lands on, along the opened recording; empty for nothing. */
export function keyAt(map: MapLibreMap, point: PointLike): string {
  const layers = PRESSED_LAYERS.filter((id) => map.getLayer(id));
  const key: unknown = map.queryRenderedFeatures(point, { layers })[0]?.properties.key;
  return typeof key === 'string' ? key : '';
}

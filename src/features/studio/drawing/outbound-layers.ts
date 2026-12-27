import type { MapLibreMap } from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { LAYERS } from '@/features/routes/map/layers';
import type { LngLat } from '@/shared/utils/geo';

import { loopClosingPoint, returnTripStart, type OutboundLine } from './loop-closing';

/* The route's other way, faint under a return trip being drawn, its two ends marked as a guide. */

const OTHER_WAY_COLOUR = STUDIO_PAINT['Paint/draw-other-way'];

export const OUTBOUND_SRC = 'draw-outbound';
const OUTBOUND_LINE = 'draw-outbound-line';
const OUTBOUND_START = 'draw-outbound-start';
const OUTBOUND_END = 'draw-outbound-end';

/** The outbound line's source and layers, laid once, under the drawing's own. */
export function addOutboundLayers(map: MapLibreMap): void {
  if (map.getSource(OUTBOUND_SRC)) return;
  map.addSource(OUTBOUND_SRC, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  });
  const under = map.getLayer(LAYERS.drawCasing) ? LAYERS.drawCasing : undefined;
  map.addLayer(
    {
      id: OUTBOUND_LINE,
      type: 'line',
      source: OUTBOUND_SRC,
      filter: ['==', ['get', 'role'], 'line'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': OTHER_WAY_COLOUR, 'line-width': 5 },
    },
    under,
  );
  // Where it began (the loop closes here): a ring. Where it ended (a return trip's
  // start is measured from here): a dot. Shape tells them apart, not colour.
  map.addLayer(
    {
      id: OUTBOUND_START,
      type: 'circle',
      source: OUTBOUND_SRC,
      filter: ['==', ['get', 'role'], 'start'],
      paint: {
        'circle-radius': 9,
        'circle-color': MAP_PAINT['Paint/casing'],
        'circle-opacity': 0.7,
        'circle-stroke-color': OTHER_WAY_COLOUR,
        'circle-stroke-width': 3,
      },
    },
    under,
  );
  map.addLayer(
    {
      id: OUTBOUND_END,
      type: 'circle',
      source: OUTBOUND_SRC,
      filter: ['==', ['get', 'role'], 'end'],
      paint: {
        'circle-radius': 5,
        'circle-color': MAP_PAINT['Paint/casing'],
        'circle-stroke-color': STUDIO_PAINT['Paint/draw-point'],
        'circle-stroke-width': 2,
      },
    },
    under,
  );
}

/** The outbound line faintly under the drawing, with its start (a ring) and end (a dot) marked. */
export interface OutboundFeature {
  type: 'Feature';
  properties: { role: 'line' | 'start' | 'end' };
  geometry: { type: 'LineString'; coordinates: LngLat[] } | { type: 'Point'; coordinates: LngLat };
}

export function outboundFeatures(outbound: OutboundLine | null): {
  type: 'FeatureCollection';
  features: OutboundFeature[];
} {
  const start = outbound && loopClosingPoint(outbound);
  const end = outbound && returnTripStart(outbound);
  if (!outbound || !start || !end) return { type: 'FeatureCollection', features: [] };
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { role: 'line' },
        geometry: { type: 'LineString', coordinates: [...outbound] },
      },
      {
        type: 'Feature',
        properties: { role: 'start' },
        geometry: { type: 'Point', coordinates: start },
      },
      {
        type: 'Feature',
        properties: { role: 'end' },
        geometry: { type: 'Point', coordinates: end },
      },
    ],
  };
}

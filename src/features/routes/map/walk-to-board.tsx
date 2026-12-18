import type { GeoJSONSource, LineLayerSpecification, MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { MAP_COLOURS } from '@/design-system/foundation/map-colours';
import { lineLength, sliceLine, type LngLat } from '@/shared/utils/geo';

import { LAYERS, useLayerReady } from './layers';
import { useMapMarker, useMarkerElement } from './use-map-marker';
import { walkMinutes, walkTimeWords } from '../model/walk-to-board';

const SRC = 'walk-to-board';
const LAYER = 'walk-to-board-line';
/** The dots' size and the step from one to the next, in px: a dash of nothing with round caps is a dot. */
const DOT_PX = 5;
const STEP_PX = 10;

/**
 * The walk's dots: the contributor page's walked colour (Map/Trail/lakad), as a walk is drawn
 * there. A look for now, until the owner designs it.
 */
const WALK_LAYER = {
  id: LAYER,
  type: 'line',
  source: SRC,
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: {
    'line-color': MAP_COLOURS['Map/Trail/lakad'],
    'line-width': DOT_PX,
    'line-dasharray': [0, STEP_PX / DOT_PX],
  },
} as const satisfies LineLayerSpecification;

interface WalkToBoardProps {
  map: MapLibreMap;
  /** The walk (useFromYou's), or null: nothing drawn. */
  walk: readonly LngLat[] | null;
}

/**
 * The walk to a route opened from Routes near: a dotted line from where the list was measured to
 * the place the route is boarded, under the routes so the line it meets reads over its end, and
 * its time in words at its middle. Its source is added as the first walk comes and kept, empty,
 * after: a basemap switch carries it over (basemap.ts).
 */
export function WalkToBoard({ map, walk }: WalkToBoardProps) {
  // Under the routes' rim, which is there once the routes' layers are (useLayerReady).
  const routesReady = useLayerReady(map, LAYERS.routesCasing);
  useEffect(() => {
    if (!routesReady || (!walk && !map.getSource(SRC))) return;
    if (!map.getSource(SRC)) {
      map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer(WALK_LAYER, LAYERS.routesCasing);
    }
    const coordinates = walk ? [...walk] : [];
    map.getSource<GeoJSONSource>(SRC)?.setData({
      type: 'FeatureCollection',
      features:
        coordinates.length > 1
          ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }]
          : [],
    });
  }, [map, walk, routesReady]);
  if (!walk || walk.length < 2) return null;
  const middle = sliceLine(walk, 0, lineLength(walk) / 2).at(-1) ?? walk[0];
  return <WalkTime map={map} at={middle} words={walkTimeWords(walkMinutes(walk))} />;
}

interface WalkTimeProps {
  map: MapLibreMap;
  at: LngLat;
  words: string;
}

/** The walk's time at its middle, in a plain pill: a look for now, until the owner designs it. */
function WalkTime({ map, at, words }: WalkTimeProps) {
  const el = useMarkerElement('walk-time', 'pointer-events-none');
  useMapMarker(map, el, at, { anchor: 'center' });
  return createPortal(
    <span className="flex rounded-full bg-surface px-2 py-1 font-sn-pro text-sm/5 font-medium whitespace-nowrap text-content-primary shadow-sm">
      {words}
    </span>,
    el,
  );
}

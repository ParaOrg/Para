import type { GeoJSONSource, MapLibreMap, MapStyleImageMissingEvent } from 'maplibre-gl';
import { useEffect } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { LAYERS, useLayerReady } from './layers';
import type { LineLook } from './livery-line';
import { REST_LAYER } from './ride-rest';
import type { DrawnWalk } from './use-street-walk';
import { FOOT_IMAGE, addFootImage } from './walk-foot';
import {
  BEHIND_LINE,
  BEHIND_SRC,
  BOARD_SRC,
  WALK_FEET,
  WALK_SRC,
  addWalkLayers,
  behindColour,
  setWalkOpacity,
} from './walk-layers';

/** The straight line drawn when no walk along the streets is found: lighter, a look for now. */
const STRAIGHT_OPACITY = 0.45;

/** The way behind where a route near is boarded, and the look of the trip it is on. */
export interface Behind {
  pale: readonly (readonly LngLat[])[];
  look: LineLook;
}

/**
 * `walk` on `map` (walk-layers.ts): its line and feet, lighter while straight, and the ring where
 * it ends. Added as the first walk comes, once the routes' rim is there to lie under, and kept,
 * empty, after: a basemap switch carries it over (basemap.ts), and the foot is drawn again for the
 * new style when it asks for it.
 */
export function useWalkDrawn(map: MapLibreMap, walk: DrawnWalk | null): void {
  const routesReady = useLayerReady(map, LAYERS.routesCasing);
  useEffect(() => {
    if (!routesReady || (!walk && !map.getSource(WALK_SRC))) return;
    addWalkLayers(map);
    setWalkOpacity(map, walk?.isStraight ? STRAIGHT_OPACITY : 1);
    const line = walk && walk.line.length > 1 ? walk.line : null;
    map.getSource<GeoJSONSource>(WALK_SRC)?.setData({
      type: 'FeatureCollection',
      features: line
        ? [
            {
              type: 'Feature',
              // Why a walk is straight, read off the map when it is looked into.
              properties: { straightBecause: walk?.straightBecause ?? null },
              geometry: { type: 'LineString', coordinates: [...line] },
            },
          ]
        : [],
    });
    const end = line?.at(-1);
    map.getSource<GeoJSONSource>(BOARD_SRC)?.setData({
      type: 'FeatureCollection',
      features: end
        ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [...end] } }]
        : [],
    });
  }, [map, walk, routesReady]);
  useEffect(() => {
    const handleImageMissing = (event: MapStyleImageMissingEvent) => {
      if (event.id === FOOT_IMAGE) addFootImage(map);
    };
    // A basemap switch carries our symbols over on top (basemap.ts): the feet go back under the
    // routes' rim, with their line.
    const handleStyleLoad = () => {
      if (map.getLayer(WALK_FEET) && map.getLayer(LAYERS.routesCasing))
        map.moveLayer(WALK_FEET, LAYERS.routesCasing);
    };
    map.on('styleimagemissing', handleImageMissing);
    map.on('style.load', handleStyleLoad);
    return () => {
      map.off('styleimagemissing', handleImageMissing);
      map.off('style.load', handleStyleLoad);
    };
  }, [map]);
}

/**
 * The way behind where a route near is boarded, in a paler shade of the trip's own colour
 * (behindColour) over the trip's pale, which is there while a trip is open. Empty with none.
 */
export function useBehindDrawn(map: MapLibreMap, behind: Behind | null): void {
  const restReady = useLayerReady(map, REST_LAYER);
  const colour = behind ? behindColour(behind.look) : null;
  const pale = behind?.pale ?? null;
  useEffect(() => {
    if (!restReady || (!pale && !map.getSource(BEHIND_SRC))) return;
    addWalkLayers(map);
    if (colour) map.setPaintProperty(BEHIND_LINE, 'line-color', colour);
    map.getSource<GeoJSONSource>(BEHIND_SRC)?.setData({
      type: 'FeatureCollection',
      features: (pale ?? []).map((path) => ({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: path.map((p) => [...p]) },
      })),
    });
  }, [map, restReady, colour, pale]);
}

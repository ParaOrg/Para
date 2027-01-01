import { LngLat, type MapLibreMap, type PaddingOptions } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';
import type { BBox } from '@/shared/utils/geo';

import { paddedMiddle, roomInPadding } from './camera-padding';
import { flyTo } from './flight';
import { APP_MOVE } from './map-view';
import { drawOnEachStyle, onceStyled } from './on-style';
import type { AreaOutlineGeometry } from '../published/area-file-schema';

const AREA_SOURCE = 'area-outline';
const HALO = 'area-outline-halo';
const DOTS = 'area-outline-dots';
/** The dots' size and the white halo's under them, and the step from one dot to the next, in px. */
const DOT_PX = 3;
const HALO_PX = 6;
const STEP_PX = 8;
/** How close a fit comes: a barangay of a few streets still shows the streets around it. */
const FIT_MAX_ZOOM = 16;
/** Room at the fit's edges, so the outline clears the search and the map's controls. */
const FIT_PADDING = { top: 80, right: 80, bottom: 80, left: 80 };

/**
 * Round dots along the line, `width` across and STEP_PX apart: a dash of nothing with round caps
 * is a dot, and the dash pattern is counted in line widths.
 */
const dotted = (width: number) => ({
  'line-width': width,
  'line-dasharray': [0, STEP_PX / width],
});

/**
 * An area's outline on the map (the Area search proposal, approved 2026-12-11): purple dots on a
 * white halo, no fill, so the streets, labels and routes inside read through. It never takes a tap,
 * so drawing goes through it. Put under the basemap's first label, so street names read over it;
 * that is under the routes and hotspots too, which were added above every label before it.
 */
function showAreaOutline(map: MapLibreMap, outline: AreaOutlineGeometry): void {
  map.addSource(AREA_SOURCE, {
    type: 'geojson',
    data: { type: 'Feature', properties: {}, geometry: outline },
  });
  const firstLabel = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id;
  const layout = { 'line-cap': 'round', 'line-join': 'round' } as const;
  map.addLayer(
    {
      id: HALO,
      type: 'line',
      source: AREA_SOURCE,
      layout,
      paint: { 'line-color': MAP_PAINT['Paint/casing'], ...dotted(HALO_PX) },
    },
    firstLabel,
  );
  // The proposal's colour/purple/10, already the trail's mark (Map/Trail/mark).
  map.addLayer(
    {
      id: DOTS,
      type: 'line',
      source: AREA_SOURCE,
      layout,
      paint: { 'line-color': MAP_COLOURS['Map/Trail/mark'], ...dotted(DOT_PX) },
    },
    firstLabel,
  );
}

function hideAreaOutline(map: MapLibreMap): void {
  for (const id of [DOTS, HALO]) {
    if (map.getLayer(id)) map.removeLayer(id);
  }
  if (map.getSource(AREA_SOURCE)) map.removeSource(AREA_SOURCE);
}

/**
 * `outline` drawn on `map` while given; gone when null, or when the caller unmounts. Drawn as soon
 * as the map has a style, whatever tiles are still coming: the pick that asks for it moves the
 * camera, so they often are, and isStyleLoaded is false until they are in.
 */
export function useAreaOutline(map: MapLibreMap | null, outline: AreaOutlineGeometry | null): void {
  useEffect(() => {
    if (!map || !outline) return;
    const stop = drawOnEachStyle(map, () => {
      // A basemap switch carries it across.
      if (!map.getSource(AREA_SOURCE)) showAreaOutline(map, outline);
    });
    return () => {
      stop();
      onceStyled(map, () => hideAreaOutline(map));
    };
  }, [map, outline]);
}

/**
 * The camera to an area's box, the whole of it in view, before its outline has loaded. `padding`:
 * more room on the sides a card covers.
 */
export function fitArea(
  map: MapLibreMap | null,
  [west, south, east, north]: BBox,
  padding: PaddingOptions = FIT_PADDING,
): void {
  if (!map) return;
  const camera = map.cameraForBounds(
    [
      [west, south],
      [east, north],
    ],
    { padding: roomInPadding(map, { ...FIT_PADDING, ...padding }), maxZoom: FIT_MAX_ZOOM },
  );
  // None: the padding leaves no room for it.
  if (!camera?.center || camera.zoom === undefined) return;
  const { lng, lat } = LngLat.convert(camera.center);
  flyTo(
    map,
    { ...camera, center: [lng, lat], zoom: camera.zoom, offset: paddedMiddle(map) },
    APP_MOVE,
  );
}

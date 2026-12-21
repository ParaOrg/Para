import type {
  ExpressionSpecification,
  FillLayerSpecification,
  LayerSpecification,
} from 'maplibre-gl';

import { MONOCHROME_PAINT } from '@/design-system/foundation/monochrome-colours';

import { STREET_DETAIL_FADE, STREET_DETAIL_ZOOM } from './street-detail-zoom';

/*
 * Monochrome's buildings (monochrome.ts): firmer than Positron's whisper, and in 3D as Colour has
 * them, standing up when the map is tilted (two fingers up or down). Only once the street detail
 * starts (STREET_DETAIL_ZOOM, the scale bar at 50 m), fading in over half a zoom: further out
 * every house's box crowded the street and place names off the map.
 */

/** A building's opacity: none before the street detail, then `full`, half a zoom in. */
const fadingIn = (full: number): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  ['zoom'],
  STREET_DETAIL_ZOOM,
  0,
  STREET_DETAIL_ZOOM + STREET_DETAIL_FADE,
  full,
];

/**
 * Positron paints buildings rgb(234,234,229) on a rgb(245,245,241) ground: a whisper. Darker,
 * and the one place the violet stays, they read as blocks. The opacity fades the edge too.
 */
export function monochromeBuildings(l: FillLayerSpecification): FillLayerSpecification {
  return {
    ...l,
    minzoom: STREET_DETAIL_ZOOM,
    paint: {
      ...l.paint,
      'fill-color': MONOCHROME_PAINT['Paint/basemap-building'],
      'fill-outline-color': MONOCHROME_PAINT['Paint/basemap-building-edge'],
      'fill-opacity': fadingIn(1),
    },
  };
}

/** Colour's 3D buildings (Liberty's `building-3d`), in Monochrome's gray. */
export const BUILDINGS_3D: LayerSpecification = {
  id: 'detail-buildings-3d',
  type: 'fill-extrusion',
  source: 'openmaptiles',
  'source-layer': 'building',
  minzoom: STREET_DETAIL_ZOOM,
  paint: {
    'fill-extrusion-color': MONOCHROME_PAINT['Paint/basemap-building'],
    'fill-extrusion-height': ['get', 'render_height'],
    'fill-extrusion-base': ['get', 'render_min_height'],
    'fill-extrusion-opacity': fadingIn(0.7),
  },
};

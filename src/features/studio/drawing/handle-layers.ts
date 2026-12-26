import type { MapLibreMap } from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';

import {
  DIAMOND_IMAGE,
  HANDLE_FILTERS,
  HANDLE_HELD_LAYER,
  HANDLE_REST_LAYER,
  REST_DIAMOND_IMAGE,
  diamondImage,
  type RgbaImage,
} from './handle-diamond';

/** A curve's handles: each an arm from its point and a dot at its end. */
export const HANDLE_SRC = 'draw-handles';
/** A handle's dot: what a drag takes hold of (draw-handle-drag.ts). */
export const HANDLE_DOT_LAYER = 'draw-handle-dots';
/** A curve's handle arm's width, and the line to the cursor's (use-cursor-line.ts): thin, as a pen tool's guides are. */
export const HANDLE_ARM_WIDTH = 1.5;

const HANDLE_COLOUR = STUDIO_PAINT['Paint/draw-handle-dot'];

/**
 * A curve's handles, under its points (the studio's Figma, D5): thin arms, and at their ends
 * diamonds, white with a violet rim, violet while a press holds one. What a press takes hold of is
 * a round dot that is not seen, a little wider than the diamond over it.
 */
export function addHandleLayers(map: MapLibreMap): void {
  map.addLayer({
    id: 'draw-handle-arms',
    type: 'line',
    source: HANDLE_SRC,
    filter: ['==', ['geometry-type'], 'LineString'],
    paint: {
      'line-color': STUDIO_PAINT['Paint/draw-handle-arm'],
      'line-width': HANDLE_ARM_WIDTH,
    },
  });
  map.addLayer({
    id: HANDLE_DOT_LAYER,
    type: 'circle',
    source: HANDLE_SRC,
    filter: HANDLE_FILTERS.dot,
    paint: { 'circle-radius': 5, 'circle-color': HANDLE_COLOUR, 'circle-opacity': 0 },
  });
  const ratio = Math.max(1, Math.round(window.devicePixelRatio || 1));
  const casing = MAP_PAINT['Paint/casing'];
  addDiamonds(map, 'dot', diamondImage(casing, HANDLE_COLOUR, ratio, 1.5), ratio);
  addDiamonds(map, 'held', diamondImage(HANDLE_COLOUR, casing, ratio), ratio);
}

/** The diamonds of the handles at rest, or of the one held. */
function addDiamonds(
  map: MapLibreMap,
  which: keyof typeof HANDLE_FILTERS,
  image: RgbaImage,
  pixelRatio: number,
): void {
  const isHeld = which === 'held';
  const name = isHeld ? DIAMOND_IMAGE : REST_DIAMOND_IMAGE;
  if (!map.hasImage(name)) map.addImage(name, image, { pixelRatio });
  map.addLayer({
    id: isHeld ? HANDLE_HELD_LAYER : HANDLE_REST_LAYER,
    type: 'symbol',
    source: HANDLE_SRC,
    filter: HANDLE_FILTERS[which],
    layout: {
      'icon-image': name,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  });
}

import type { GeoJSONSource } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { EMPTY } from './draw-layers';

/** What a hover source shows: a line (the cursor line, Snap's preview) or a point (the ghost). */
type HoverShape =
  { type: 'LineString'; coordinates: LngLat[] } | { type: 'Point'; coordinates: LngLat };

/** A hover source's two writes. */
export interface HoverSource {
  show: (geometry: HoverShape) => void;
  clear: () => void;
}

/**
 * One of the drawing's hover sources, written as the mouse moves: its one
 * shape, or nothing. Away from where it shows, the mouse clears it move
 * after move, and each write is an update of the map's source; so it is
 * cleared only when it may show something. It starts as unknown, so the
 * first clear writes.
 */
export function hoverSource(src: GeoJSONSource): HoverSource {
  let isShown = true;
  return {
    show: (geometry) => {
      isShown = true;
      src.setData({
        type: 'FeatureCollection',
        features: [{ type: 'Feature', properties: {}, geometry }],
      });
    },
    clear: () => {
      if (isShown) src.setData(EMPTY);
      isShown = false;
    },
  };
}

import type { MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { nearestWithin } from './draw-gestures';

/** A pixel on the map. */
interface Pixel {
  x: number;
  y: number;
}

/**
 * A finger within this many pixels of one of the drawing's points is on that point, the nearest
 * one winning. A dot is a few pixels across; a finger is not, and a tap just beside a dot would
 * otherwise insert a second point on the line under it.
 */
const FINGER_PX = 20;

/** The drawing's point nearest a finger at `finger`, if one is within reach. */
export function pointUnderFinger(
  map: MapLibreMap,
  points: readonly LngLat[],
  finger: Pixel,
): number | null {
  return nearestWithin(
    points.map((c) => map.project(c)),
    finger,
    FINGER_PX,
  );
}

/**
 * The fingers on the map, in its pixels. A touch event lists every finger on the screen, and
 * MapLibre's points and centre count them all, so a thumb resting on the toolbar would turn one
 * finger on a point into a pinch, and its lifting would never end the drag.
 */
export function fingersOnMap(map: MapLibreMap, event: TouchEvent): Pixel[] {
  const container = map.getCanvasContainer();
  const { left, top } = container.getBoundingClientRect();
  return [...event.touches]
    .filter((f) => f.target instanceof Node && container.contains(f.target))
    .map((f) => ({ x: f.clientX - left, y: f.clientY - top }));
}

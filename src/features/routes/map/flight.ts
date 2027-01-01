import type { FlyToOptions, MapLibreMap } from 'maplibre-gl';

import { cssDurationMs } from '@/shared/utils/css-duration';
import type { LngLat } from '@/shared/utils/geo';
import { prefersReducedMotion } from '@/shared/utils/motion';

import { offsetInPadding } from './camera-padding';

/** The longest a flight takes (tokens.css). Written out whole, or Tailwind drops the token. */
const FLIGHT_LIMIT = '--transition-duration-flight';
/** MapLibre's own flight, its flyTo defaults: how far it climbs, and its screenfuls a second. */
const CURVE = 1.42;
const SPEED = 1.2;
/** The world's width at zoom 0, in px. */
const WORLD_PX = 512;

interface Flight {
  /** The longer side of the map on the screen. */
  spanPx: number;
  /** From start to end over the ground, at the zoom it starts at. */
  pathPx: number;
  /** Zoom levels closer at the end; negative for farther out. */
  zoomBy: number;
}

/**
 * How long MapLibre takes over a flight left to itself, in milliseconds: its flyTo's formula (van
 * Wijk and Nuij, "Smooth and efficient zooming and panning", 2003). Needed because its own
 * `maxDuration` jumps, with no flight, when a trip would take longer.
 */
export function flightMs({ spanPx, pathPx, zoomBy }: Flight): number {
  const endSpanPx = spanPx / 2 ** zoomBy;
  // All but in place: only the zoom changes.
  if (pathPx < 0.001) return (1000 * Math.abs(Math.log(endSpanPx / spanPx))) / CURVE / SPEED;
  const climb = CURVE ** 2 * pathPx;
  const widened = endSpanPx ** 2 - spanPx ** 2;
  const start = Math.asinh((widened + climb ** 2) / (2 * spanPx * climb));
  const end = Math.asinh((widened - climb ** 2) / (2 * endSpanPx * climb));
  return (1000 * (start - end)) / CURVE / SPEED;
}

/** Where a point is on MapLibre's flat world at `zoom`, in px. */
function onWorld([lng, lat]: LngLat, zoom: number): [number, number] {
  const size = WORLD_PX * 2 ** zoom;
  const north = Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI);
  return [(lng / 360) * size, -north * size];
}

interface FlyToCamera extends FlyToOptions {
  center: LngLat;
  zoom: number;
  /** Where the centre lands from the map's middle, in px. */
  offset?: [number, number];
}

/**
 * The camera flown to `camera` as MapLibre flies, but never for longer than the flight limit: a far
 * place takes the same path, out and in again, faster. A near one keeps the time it had. With less
 * motion asked for, MapLibre goes there at once.
 */
export function flyTo(
  map: MapLibreMap,
  camera: FlyToCamera,
  data?: Readonly<Record<string, unknown>>,
): void {
  const { center, zoom } = camera;
  const [right, down] = offsetInPadding(map, camera.offset ?? [0, 0]);
  const { clientWidth, clientHeight } = map.getContainer();
  const startZoom = map.getZoom();
  const middle = map.project(map.getCenter());
  const from = map.unproject([middle.x + right, middle.y + down]);
  const [startX, startY] = onWorld([from.lng, from.lat], startZoom);
  const [endX, endY] = onWorld(center, startZoom);
  const natural = flightMs({
    spanPx: Math.max(clientWidth, clientHeight),
    pathPx: Math.hypot(endX - startX, endY - startY),
    zoomBy: zoom - startZoom,
  });
  const limit = cssDurationMs(
    getComputedStyle(document.documentElement).getPropertyValue(FLIGHT_LIMIT),
  );
  const isTooLong = limit !== null && natural > limit;
  const flight = { ...camera, offset: [right, down] satisfies [number, number] };
  // MapLibre's flight drops the offset with less motion asked for; its ease, at once too, keeps it.
  if (prefersReducedMotion()) map.easeTo(flight, data);
  else map.flyTo(isTooLong ? { ...flight, duration: limit } : flight, data);
}

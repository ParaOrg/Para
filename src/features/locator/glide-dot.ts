import type { Marker } from 'maplibre-gl';

import { haversine, type LngLat } from '@/shared/utils/geo';
import { prefersReducedMotion } from '@/shared/utils/motion';

import { FOLLOW_MS } from './locator-rules';

/**
 * Farther than this from where the dot stands, a new fix is a jump: after a long gap or a bad fix,
 * a glide would show a way nobody went. A bus at 100 km/h covers it in about 7 s.
 */
export const GLIDE_MAX_M = 200;

/** Whether the dot glides from one place to the other, or is simply there. */
export function isGlide(from: LngLat, to: LngLat): boolean {
  const metres = haversine(from, to);
  return metres > 0 && metres <= GLIDE_MAX_M;
}

/**
 * How far along the camera's move is at `t` of its time, 0 to 1: MapLibre's own easing,
 * cubic-bezier(0.25, 0.1, 0.25, 1), which it does not export. Solved by halving: 20 steps are
 * finer than a pixel.
 */
export function cameraEase(t: number): number {
  let [low, high] = [0, 1];
  for (let i = 0; i < 20; i++) {
    const s = (low + high) / 2;
    const time = 0.75 * s * (1 - s) ** 2 + 0.75 * s ** 2 * (1 - s) + s ** 3;
    if (time < t) low = s;
    else high = s;
  }
  const s = (low + high) / 2;
  return 0.3 * s * (1 - s) ** 2 + 3 * s ** 2 * (1 - s) + s ** 3;
}

/**
 * The commuter's dot to a new fix, in step with the camera that follows it (useFollowCamera): the
 * same time and easing, so the two move as one. Returns what stops it where it is, for the next
 * fix to take it on from there.
 */
export function glideDot(marker: Marker, to: LngLat): (() => void) | undefined {
  const { lng, lat } = marker.getLngLat();
  if (prefersReducedMotion() || !isGlide([lng, lat], to)) {
    marker.setSubpixelPositioning(false).setLngLat(to);
    return undefined;
  }
  const start = performance.now();
  // Between whole pixels while it moves, or a walk's few pixels would go in steps.
  marker.setSubpixelPositioning(true);
  let frame = requestAnimationFrame(function step() {
    const t = Math.min((performance.now() - start) / FOLLOW_MS, 1);
    if (t === 1) {
      marker.setSubpixelPositioning(false).setLngLat(to);
      return;
    }
    const along = cameraEase(t);
    marker.setLngLat([lng + (to[0] - lng) * along, lat + (to[1] - lat) * along]);
    frame = requestAnimationFrame(step);
  });
  return () => cancelAnimationFrame(frame);
}

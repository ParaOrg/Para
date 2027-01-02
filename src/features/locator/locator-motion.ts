import { haversine, type LngLat } from '@/shared/utils/geo';

import type { Fix } from './locator-rules';

/** Degrees between two headings, the short way round. */
export function apart(a: number, b: number): number {
  return Math.abs(((((a - b) % 360) + 540) % 360) - 180);
}

/** One fix of a run, as the speed is worked out from it. */
export interface Sample {
  at: LngLat;
  accuracy: number;
  time: number;
}

/**
 * Speed from a run of fixes, in metres a second, for a browser that gives none (a laptop, an
 * emulator, many phones indoors). The last fix against the newest one at least 2 s older, so two
 * fixes a second apart do not read GPS jitter as a sprint.
 */
export function speedFrom(fixes: readonly Sample[]): number {
  const last = fixes.at(-1);
  const ref = last && fixes.findLast((fix) => last.time - fix.time >= 2000);
  return last && ref ? haversine(ref.at, last.at) / ((last.time - ref.time) / 1000) : 0;
}

/** A position as the browser's watch gives it, as far as a fix is made of it. */
export interface WatchPosition {
  coords: {
    latitude: number;
    longitude: number;
    accuracy: number;
    speed: number | null;
  };
  timestamp: number;
}

/** A fix and the run of fixes it joins. */
export interface FixRun {
  fix: Fix;
  run: Sample[];
}

/**
 * The fix for a position the watch has given, and the run of fixes it joins: those of the last
 * 15 s and this one. The browser's speed is kept when it gives one, else worked out from the run.
 * `now` stands in for a position with no timestamp.
 */
export function fixFrom(position: WatchPosition, run: readonly Sample[], now: number): FixRun {
  const { coords } = position;
  const at: LngLat = [coords.longitude, coords.latitude];
  const time = position.timestamp || now;
  const next = [
    ...run.filter((f) => time - f.time < 15_000),
    { at, accuracy: coords.accuracy, time },
  ];
  const speed = coords.speed !== null && coords.speed >= 0 ? coords.speed : speedFrom(next);
  return { fix: { at, accuracy: coords.accuracy, speed, time }, run: next };
}

/** What a phone's orientation event says, as far as a heading goes. */
export interface Orientation {
  alpha: number | null;
  absolute: boolean;
  webkitCompassHeading?: number;
}

/**
 * The way the phone's top faces, degrees clockwise from north, turned for
 * a screen held sideways: Safari's own compass heading, or an absolute
 * `alpha` (counter-clockwise from north, so turned round). Null: the
 * event has none — an `alpha` relative to wherever the phone started.
 */
export function compassHeading(e: Orientation, screenAngle: number): number | null {
  let h: number | null = null;
  if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading))
    h = e.webkitCompassHeading;
  else if (e.absolute && e.alpha !== null) h = 360 - e.alpha;
  return h === null ? null : (((h + screenAngle) % 360) + 360) % 360;
}

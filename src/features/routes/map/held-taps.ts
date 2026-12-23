import type { MapLibreMap } from 'maplibre-gl';

/**
 * What a held map does with a tap: `dropped`, nothing answers it; `as-empty`, it is the empty map's
 * wherever it lands (useEmptyMapTap).
 */
export type TapHold = 'dropped' | 'as-empty';

const held = new WeakMap<MapLibreMap, TapHold>();

/**
 * How `map`'s taps are held, undefined when they are not: the public map drops them while a trip
 * is open, and takes each as the empty map's while a card is one step over another: a place's with
 * a trip waiting behind it, or Go here over its place's (useOthersHidden). Its lines and its hotspots then let a tap by, and no hand shows over them. The
 * marks drawn over the map (a hintuan on the trip, an end's name) are buttons of their own and
 * still answer.
 */
export function tapHoldOf(map: MapLibreMap): TapHold | undefined {
  return held.get(map);
}

/** Whether `map`'s taps are held, either way. */
export function areTapsHeld(map: MapLibreMap): boolean {
  return held.has(map);
}

/** Holds `map`'s taps, or, with null, lets them go again. */
export function holdTaps(map: MapLibreMap, hold: TapHold | null): void {
  if (hold) held.set(map, hold);
  else held.delete(map);
}

import type { MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import type { Bounds } from './framing';

/** The closest a trip taken in whole is shown. */
export const TRIP_MAX_ZOOM = 16;

/** A trip the camera took in whole (overview), and the height of sheet it was framed above, in px. */
export interface FramedTrip {
  bounds: Bounds;
  abovePx: number;
}

/*
 * What the commuter is looking at, for the map to keep in the middle as a sheet moves
 * (sheet-follow.ts): themselves while the camera follows them, or a trip taken in whole. With
 * neither it is the point in the middle of the map in sight, which needs no telling.
 */
const commuters = new WeakMap<MapLibreMap, LngLat>();
const trips = new WeakMap<MapLibreMap, FramedTrip>();

/** The camera is on the commuter, at `at`; null once it is not. */
export function lookAtCommuter(map: MapLibreMap, at: LngLat | null): void {
  if (at) commuters.set(map, at);
  else commuters.delete(map);
}

/** The camera has a trip whole; null once any other move takes it away. */
export function lookAtTrip(map: MapLibreMap, trip: FramedTrip | null): void {
  if (trip) trips.set(map, trip);
  else trips.delete(map);
}

/** Where the commuter is, while the camera follows them. */
export const commuterInView = (map: MapLibreMap): LngLat | null => commuters.get(map) ?? null;

/** The trip the camera has whole. */
export const tripInView = (map: MapLibreMap): FramedTrip | null => trips.get(map) ?? null;

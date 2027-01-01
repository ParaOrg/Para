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

/** The view the camera has of the commuter, or is on its way to. */
export interface CommuterView {
  center: LngLat;
  zoom: number;
  bearing: number;
  pitch: number;
}

/*
 * What the commuter is looking at, for the map to keep in the middle as a sheet moves
 * (sheet-follow.ts): themselves while the camera follows them, or a trip taken in whole. With
 * neither it is the point in the middle of the map in sight, which needs no telling.
 */
const commuters = new WeakMap<MapLibreMap, CommuterView>();
const trips = new WeakMap<MapLibreMap, FramedTrip>();

/** The camera is on the commuter; null once it is not. */
export function lookAtCommuter(map: MapLibreMap, view: CommuterView | null): void {
  if (view) commuters.set(map, view);
  else commuters.delete(map);
}

/** The camera has a trip whole; null once any other move takes it away. */
export function lookAtTrip(map: MapLibreMap, trip: FramedTrip | null): void {
  if (trip) trips.set(map, trip);
  else trips.delete(map);
}

/** The view of the commuter, while the camera follows them. */
export const commuterInView = (map: MapLibreMap): CommuterView | null => commuters.get(map) ?? null;

/** The trip the camera has whole. */
export const tripInView = (map: MapLibreMap): FramedTrip | null => trips.get(map) ?? null;

import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';

import type { Snap } from '@/shared/ui/sheet-gesture';
import { bboxOf, type LngLat } from '@/shared/utils/geo';

import { paddingOf, roomInPadding } from './camera-padding';
import { lookAtTrip, TRIP_MAX_ZOOM } from './camera-subject';
import type { Bounds } from './framing';
import { APP_MOVE } from './map-view';
import { roomToFit } from './sheet-clear';
import type { Room } from './sheet-room';
import { restingPitch } from './view-mode';

/*
 * The camera taking in routes whole — the Overview button (useOverview), an end
 * picked — zooming in or out, clear of the card's sheet. Choosing a route moves
 * nothing: opening a trip, SWITCH, the filter and opening the route list leave
 * the camera the commuter's until they ask (the owner, 2026-11-23). Choosing a
 * place, or yourself, still takes the camera there. A sheet moved keeps what is
 * in the middle there, a trip taken in whole with it (sheet-follow.ts).
 */

type MoveData = Readonly<Record<string, unknown>>;

/**
 * The camera takes in these lines whole, zooming in or out, clear of the
 * sheet on show. `data` rides on the move's events: APP_MOVE, or what tells
 * the Overview button's fit (useOverview).
 */
export function overview(
  map: MapLibreMap,
  lines: readonly (readonly LngLat[])[],
  dock: HTMLElement | null,
  snap: Snap,
  data: MoveData = APP_MOVE,
): void {
  const points = lines.filter((l) => l.length >= 2).flat();
  if (points.length < 2) return;
  const [w, s, e, n] = bboxOf(points);
  const bounds: Bounds = [
    [w, s],
    [e, n],
  ];
  const { room, abovePx } = roomToFit(map.getContainer(), dock, snap);
  const padding = roomInPadding(map, room);
  map.fitBounds(bounds, { padding, maxZoom: TRIP_MAX_ZOOM, duration: 700, linear: true }, data);
  // After the move starts, which lets go of the trip in view before it.
  lookAtTrip(map, { bounds, abovePx });
}

/**
 * An end picked after a start: the camera takes in the ride from the start to
 * the end, clear of the sheet, which stays where it is (the owner's rule).
 * `picks` counts those ends;
 * the ride is read in the render the pick makes, and with none there (an end
 * the line can't take the ride to) the camera stays, the pick's own glide
 * taking it there (useRideTo).
 */
export function useRideOverview(
  map: MapLibreMap | null,
  ride: readonly (readonly LngLat[])[] | null,
  picks: number,
  dock: () => HTMLElement | null,
  snap: Snap,
): void {
  const rideRef = useRef(ride);
  // Kept current as each render commits, ahead of the effect below.
  useLayoutEffect(() => {
    rideRef.current = ride;
  });
  useEffect(() => {
    const lines = rideRef.current;
    if (!map || picks === 0 || !lines) return;
    overview(map, lines, dock(), snap);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only as an end is picked (see above): the count says when
  }, [map, picks]);
}

/** A kept camera: where it was, not its tilt, which comes back as the view chosen now (restingPitch). */
export interface KeptCamera {
  center: LngLat;
  zoom: number;
  bearing: number;
  /** The sheet's height it stood clear of (sheet-follow.ts), for the same view back. */
  padding: Room;
}

/** The camera as it is, to come back to. */
export function cameraToKeep(map: MapLibreMap): KeptCamera {
  const { lng, lat } = map.getCenter();
  return {
    center: [lng, lat],
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    padding: paddingOf(map),
  };
}

/**
 * A hotspot's RouteCard picked and let go: the camera goes back to where the
 * commuter had it before the pick's overview (the owner's call). `keep` as a
 * card is picked with none picked yet — so moving between cards keeps the
 * camera from before them all — and `back` as it is let go.
 */
export function useCameraBefore(map: MapLibreMap | null) {
  const kept = useRef<KeptCamera | null>(null);
  // One object for the map's life, so an effect may name it.
  return useMemo(
    () => ({
      /** The camera now kept — or, given, one kept by another (`held`). */
      keep: (at: KeptCamera | null = null) => {
        if (map) kept.current = at ?? cameraToKeep(map);
      },
      /** What is kept, if anything. */
      held: () => kept.current,
      back: () => {
        const was = kept.current;
        kept.current = null;
        if (map && was) map.easeTo({ ...was, pitch: restingPitch(), duration: 700 }, APP_MOVE);
      },
      /** Let it go, the camera staying where it is. */
      forget: () => {
        kept.current = null;
      },
    }),
    [map],
  );
}

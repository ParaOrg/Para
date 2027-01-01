import { LngLat as MapLngLat, type MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { paddingOf } from './camera-padding';
import { commuterInView, TRIP_MAX_ZOOM, type FramedTrip } from './camera-subject';
import { heightOutOfFit, middleInSight, type SheetCamera } from './sheet-follow-camera';
import { FIT_MARGIN_PX } from './sheet-room';

/** Each frame's move takes over from the last with no 'moveend' between (trackpad-wheel.ts). */
const ONE_MOVE = { easeId: 'sheet-follow', duration: 200, easing: () => 1, essential: true };

/** How much of `map`'s foot `sheet` covers now, mid-glide too: none where it floats beside it. */
export function coveredBy(sheet: HTMLElement, map: HTMLElement): number {
  const over = sheet.getBoundingClientRect();
  const under = map.getBoundingClientRect();
  return over.width < under.width - 1 ? 0 : Math.max(0, under.bottom - over.top);
}

/** How close the camera is, and which way it is turned and tilted. */
const turnOf = (map: MapLibreMap) => ({
  zoom: map.getZoom(),
  bearing: map.getBearing(),
  pitch: map.getPitch(),
});

/** The camera as it stands, its centre the point in the middle of the map in sight above `above`. */
export function cameraNow(map: MapLibreMap, above: number): SheetCamera {
  const padding = paddingOf(map).bottom;
  const { clientWidth, clientHeight } = map.getContainer();
  const { lng, lat } =
    Math.abs(padding - above) < 1
      ? map.getCenter()
      : map.unproject([clientWidth / 2, middleInSight(clientHeight, above)]);
  return { above, padding, center: [lng, lat], ...turnOf(map) };
}

/**
 * The camera clear of `covered` px of sheet: on `trip`, taken in whole, fitted afresh there, else
 * on the commuter it follows, in the whole view it has of them, else on `kept`.
 */
export function cameraAbove(
  map: MapLibreMap,
  covered: number,
  { trip, kept }: { trip: FramedTrip | null; kept: LngLat },
): SheetCamera {
  const clear = { ...turnOf(map), above: covered, padding: covered };
  if (trip) {
    // Even on both sides, so the fit's centre is the trip's own middle; on top of the padding.
    const out = heightOutOfFit(map.getContainer().clientHeight, covered, trip.abovePx);
    const side = (out - paddingOf(map).bottom) / 2;
    const padding = { top: side, bottom: side, left: FIT_MARGIN_PX, right: FIT_MARGIN_PX };
    const fit = map.cameraForBounds(trip.bounds, { padding, maxZoom: TRIP_MAX_ZOOM });
    if (fit?.center && fit.zoom !== undefined) {
      const { lng, lat } = MapLngLat.convert(fit.center);
      return { ...clear, center: [lng, lat], zoom: fit.zoom };
    }
  }
  return { ...clear, center: kept, ...commuterInView(map) };
}

/**
 * Puts the camera at `to`, its centre in the middle of the map in sight, and draws it in this
 * frame: left to MapLibre's next, the map trails the sheet by one. `isSeen`: something moves.
 */
export function moveToSheet(map: MapLibreMap, to: SheetCamera, isSeen = true): void {
  const { clientHeight } = map.getContainer();
  const middleY = middleInSight(clientHeight, to.above);
  map.easeTo(
    {
      ...ONE_MOVE,
      center: to.center,
      zoom: to.zoom,
      bearing: to.bearing,
      pitch: to.pitch,
      padding: { top: 0, bottom: to.padding, left: 0, right: 0 },
      offset: [0, middleY - middleInSight(clientHeight, to.padding)],
    },
    { sheetMiddleY: isSeen ? middleY : null },
  );
  map.redraw();
}

/**
 * After one card gave way to another: the padding the last left brought to `covered`, this one's
 * height, so a tilt or a key's zoom turns about the middle in sight. On a flat map nothing on
 * screen moves for it; a tilted one would, and waits for its sheet to.
 */
export function restOnPadding(map: MapLibreMap, covered: number): void {
  const { bottom } = paddingOf(map);
  if (bottom === 0 || Math.abs(bottom - covered) < 1) return;
  if (map.getPitch() !== 0 || map.isMoving()) return;
  moveToSheet(map, { ...cameraNow(map, covered), padding: covered }, false);
}

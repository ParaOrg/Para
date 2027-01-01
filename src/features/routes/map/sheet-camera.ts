import { LngLat as MapLngLat, type MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { paddingOf } from './camera-padding';
import { commuterInView, TRIP_MAX_ZOOM, tripInView } from './camera-subject';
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

/** The camera as it stands, its centre the point in the middle of the map in sight above `above`. */
export function cameraNow(map: MapLibreMap, above: number): SheetCamera {
  const padding = paddingOf(map).bottom;
  const { clientWidth, clientHeight } = map.getContainer();
  const { lng, lat } =
    Math.abs(padding - above) < 1
      ? map.getCenter()
      : map.unproject([clientWidth / 2, middleInSight(clientHeight, above)]);
  return { above, padding, center: [lng, lat], zoom: map.getZoom() };
}

/**
 * The camera clear of `covered` px of sheet: on a trip taken in whole, fitted afresh there, else
 * on the commuter it follows, else on `kept`.
 */
export function cameraAbove(map: MapLibreMap, covered: number, kept: LngLat): SheetCamera {
  const clear = { above: covered, padding: covered };
  const trip = tripInView(map);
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
  return { ...clear, center: commuterInView(map) ?? kept, zoom: map.getZoom() };
}

/**
 * Puts the camera at `to`, its centre in the middle of the map in sight, and draws it in this
 * frame: left to MapLibre's next, the map trails the sheet by one.
 */
export function moveToSheet(map: MapLibreMap, to: SheetCamera): void {
  const { clientHeight } = map.getContainer();
  const sheetMiddleY = middleInSight(clientHeight, to.above);
  map.easeTo(
    {
      ...ONE_MOVE,
      center: to.center,
      zoom: to.zoom,
      padding: { top: 0, bottom: to.padding, left: 0, right: 0 },
      offset: [0, sheetMiddleY - middleInSight(clientHeight, to.padding)],
    },
    { sheetMiddleY },
  );
  map.redraw();
}

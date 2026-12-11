import { zoomForScale, type LngLat } from '@/shared/utils/geo';

import { routesBounds, type Bounds, type OpeningView } from './framing';
import { SCALE_RULE_LAT } from './saved-hotspots-labels';
import { busiestHotspot } from '../model/busiest-hotspot';
import { openingIndex } from '../published/fetch-index';

/** The most ground the scale bar's width covers at the opening view: about 1 km. */
const OPENING_WITHIN_M = 1000;

/**
 * The public map's opening zoom: where the scale bar's 100 px cover 1 km (zoom 12.89), close
 * enough for a commuter's own streets, the routes alone on them; the hotspots' pins, names and
 * terminals come in a step closer (PINS_FROM_ZOOM, NAMES_FROM).
 */
export const OPENING_ZOOM = zoomForScale(OPENING_WITHIN_M, SCALE_RULE_LAT);

/** The middle of a box. */
export const middleOf = ([[west, south], [east, north]]: Bounds): LngLat => [
  (west + east) / 2,
  (south + north) / 2,
];

/** A pending or successful view is shared. A missing view can be retried after a reload. */
let asked: Promise<OpeningView | null> | null = null;

/**
 * Where the public map opens (MapView's `openOn`): at OPENING_ZOOM, on the busiest spot, where the
 * most routes meet (busiestHotspot), worked out from the index the map opens on; with no hotspot
 * linked, the middle of the routes; null with neither. A null result is retried on the next call.
 * A view later than MapView waits for, and the commuter once located, are useOpeningCamera's.
 */
export const openingView = (): Promise<OpeningView | null> => {
  if (asked) return asked;
  const request = openingIndex().then((index) => {
    if (!index) return null;
    const busiest = busiestHotspot(index.hotspots, index.links, index.directions);
    const box = routesBounds(index.directions);
    const center = busiest?.point.coordinates ?? (box && middleOf(box));
    return center ? { center, zoom: OPENING_ZOOM } : null;
  });
  asked = request;
  void request.then(
    (view) => {
      if (!view && asked === request) asked = null;
    },
    () => {
      if (asked === request) asked = null;
    },
  );
  return request;
};

import type { LngLat } from '@/shared/utils/geo';

import { readPublishedIndex } from './published-source';
import { LABEL_FONT } from './trail-label-image';
import type { PlaceOf } from './trail-marks';
import { NO_NEARBY_PLACE, stopPlaceName } from '../stop-notes/stop-place';

/**
 * Reads the published hotspots, and names a flagged stop by them in the words Stops notes uses; and
 * the labels' font, which a canvas does not wait for. A stop is named once: the trail is laid out
 * again at every fix, for hours.
 */
export async function readTrailPlaces(): Promise<PlaceOf> {
  const [{ hotspots }] = await Promise.all([
    readPublishedIndex(),
    // Unread, the labels are written in the phone's own letters.
    document.fonts.load(LABEL_FONT).catch(() => undefined),
  ]);
  const named = new WeakMap<LngLat, string>();
  return (at) => {
    const place = named.get(at) ?? stopPlaceName(at, hotspots);
    named.set(at, place);
    return place === NO_NEARBY_PLACE ? null : place;
  };
}

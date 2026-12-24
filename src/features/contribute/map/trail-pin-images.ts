import type { MapLibreMap } from 'maplibre-gl';

import { endImage, startImage } from '@/features/routes/map/trail-end-image';
import { flagImage } from '@/features/routes/map/trail-flag-image';
import { labelImage } from '@/features/routes/map/trail-label-image';
import { FOOT_IMAGE, addFootImage } from '@/features/routes/map/walk-foot';

import { END_IMAGE, FLAG_IMAGE, LABEL_IMAGE, START_IMAGE } from './trail-pins';

const DRAWINGS: ReadonlyMap<string, () => ImageData | null> = new Map([
  [FLAG_IMAGE, flagImage],
  [START_IMAGE, startImage],
  [END_IMAGE, endImage],
]);

const imageOf = (id: string): ImageData | null | undefined =>
  id.startsWith(LABEL_IMAGE) ? labelImage(id.slice(LABEL_IMAGE.length)) : DRAWINGS.get(id)?.();

/**
 * Gives the map the trail's image `id`, if it is one and the map lacks it: the foot along a walk, a
 * pin or a label. On first use, and after a basemap switch brings a style without them.
 */
export function addTrailImage(map: MapLibreMap, id: string): void {
  if (id === FOOT_IMAGE) addFootImage(map);
  const image = map.hasImage(id) ? null : imageOf(id);
  // Drawn at twice its size, for a sharp screen.
  if (image) map.addImage(id, image, { pixelRatio: 2 });
}

/** Gives the map the foot and every pin it lacks. */
export const addTrailImages = (map: MapLibreMap): void => {
  for (const id of [FOOT_IMAGE, ...DRAWINGS.keys()]) addTrailImage(map, id);
};

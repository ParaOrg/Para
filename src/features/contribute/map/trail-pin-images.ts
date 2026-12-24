import type { MapLibreMap } from 'maplibre-gl';

import { endImage, startImage } from './trail-end-image';
import { flagImage } from './trail-flag-image';
import { labelImage } from './trail-label-image';
import { END_IMAGE, FLAG_IMAGE, LABEL_IMAGE, START_IMAGE } from './trail-pins';

const DRAWINGS: ReadonlyMap<string, () => ImageData | null> = new Map([
  [FLAG_IMAGE, flagImage],
  [START_IMAGE, startImage],
  [END_IMAGE, endImage],
]);

const imageOf = (id: string): ImageData | null | undefined =>
  id.startsWith(LABEL_IMAGE) ? labelImage(id.slice(LABEL_IMAGE.length)) : DRAWINGS.get(id)?.();

/** Draws the pin or the label `id` and gives it to the map, unless the map has it by now. */
export function drawTrailPin(map: MapLibreMap, id: string): void {
  const image = map.hasImage(id) ? null : imageOf(id);
  // Drawn at twice its size, for a sharp screen.
  if (image) map.addImage(id, image, { pixelRatio: 2 });
}

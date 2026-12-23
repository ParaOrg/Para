import type { MapLibreMap } from 'maplibre-gl';

import { retryingImport } from '@/shared/utils/retrying-import';

/** The pin a flagged stop is drawn as. */
export const FLAG_IMAGE = 'recording-trail-flag';

/** How wide the pin's stem is, in CSS pixels. */
export const FLAG_STEM_WIDTH = 4;

/** Where the pin's point is, from the image's bottom-left corner: the stem's middle, at its foot. */
export const FLAG_POINT_X = FLAG_STEM_WIDTH / 2;

/** The pin's drawing, its own chunk: no map shows a flag as the page opens. */
const loadFlagImage = retryingImport(() => import('./trail-flag-image'));
/** The drawing once it is here, so a map that asks for the pin has it before it draws its flags. */
let drawFlagImage: ((map: MapLibreMap) => void) | null = null;

/**
 * Gives the map the pin when it has none: ahead of the first flag, and after a basemap swaps the
 * style. MapLibre draws the flags already placed once the pin comes. `isGone` says the map is no
 * longer the page's, so nothing is added to it.
 */
export async function addFlagImage(map: MapLibreMap, isGone: () => boolean): Promise<void> {
  try {
    drawFlagImage ??= (await loadFlagImage()).drawFlagImage;
    if (!isGone()) drawFlagImage(map);
  } catch (error) {
    // The ride and its flags are kept all the same; the map asks again at the next flag.
    console.warn('The flag for a marked stop could not be fetched; the map shows none.', error);
  }
}

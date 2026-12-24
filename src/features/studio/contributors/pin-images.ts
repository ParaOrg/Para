import type { RecordingPin } from './opened-data';
import { HINTO_IMAGE, PLACE_IMAGE, RIDE_IMAGE, RIDE_LIT_IMAGE } from './recording-images';

/** The images with words in them that `pins` stand on the map with. */
export const imagesOf = (pins: readonly RecordingPin[]): Set<string> =>
  new Set(
    pins.flatMap(({ kind, words }) => {
      if (kind === 'hinto') return [HINTO_IMAGE + words];
      if (kind === 'flag' && words) return [PLACE_IMAGE + words];
      return kind === 'ride' ? [RIDE_IMAGE + words, RIDE_LIT_IMAGE + words] : [];
    }),
  );

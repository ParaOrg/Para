import { entranceSignUrl, type EntranceSignSize } from './entrance-sign-svg';
import type { Entrance } from '../model/entrance';

/** How many of a picture's pixels make one of the map's: give `addImage` the same number. */
export const ENTRANCE_SIGN_PIXEL_RATIO = 2;

/** A sign's name among the map's images. */
export function entranceSignImageId({ line, way }: Entrance, size: EntranceSignSize): string {
  return `entrance-sign-${line}-${way}-${size}`;
}

/**
 * The sign as a picture for the map's `addImage`, at `size` and twice as sharp. Without the
 * component's shadow: the clear edge a shadow needs would widen what a tap and the map's other
 * signs take the picture to cover. Rejects when the browser cannot draw it.
 */
export function loadEntranceSignImage(
  entrance: Entrance,
  size: EntranceSignSize,
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error(`No picture for ${entranceSignImageId(entrance, size)}`));
    image.src = entranceSignUrl(entrance, size * ENTRANCE_SIGN_PIXEL_RATIO);
  });
}

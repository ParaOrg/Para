/** The layer that draws Satellite's photo in place of a drawn ground (basemap.ts, satelliteStyle). */
export const PHOTO_LAYER = 'imagery';

/**
 * The attribute on the map's container while its ground is the photo. The labels drawn in the
 * line's colour read it to write in white there (PHOTO_WORDS in livery-line.ts, whose Tailwind
 * variant spells the same name).
 */
export const PHOTO_GROUND = 'data-photo-ground';

/** What following asks of the map: MapView hands its own. */
interface Grounded {
  on(type: 'styledata', listener: () => void): unknown;
  getLayer(id: string): unknown;
  getContainer(): Pick<HTMLElement, 'toggleAttribute'>;
}

/**
 * Keeps PHOTO_GROUND on the map's container while the photo is drawn, from the first style through
 * every design switched to (applyBasemap). The labels beside the line are DOM markers, with no paint
 * MapLibre could set, so their look follows the container. Toggled to what it already is, the
 * attribute does not change, and the page restyles nothing.
 */
export function followPhotoGround(map: Grounded): void {
  map.on('styledata', () => {
    map.getContainer().toggleAttribute(PHOTO_GROUND, map.getLayer(PHOTO_LAYER) !== undefined);
  });
}

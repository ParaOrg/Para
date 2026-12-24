import type { MapLibreMap } from 'maplibre-gl';

import { retryingImport } from '@/shared/utils/retrying-import';

import type * as PinImages from './trail-pin-images';

/*
 * The pins a recording's trail stands on the map: a flagged stop, the label beside it, and where it
 * began and ended. The trail's layers name them here; their drawings are a chunk of their own, off
 * the page's opening path, fetched with the recording screens (use-screen-warmup.ts).
 */

/** The pin a flagged stop is drawn as. */
export const FLAG_IMAGE = 'recording-trail-flag';
export const START_IMAGE = 'recording-trail-start';
export const END_IMAGE = 'recording-trail-end';
const PINS: readonly string[] = [FLAG_IMAGE, START_IMAGE, END_IMAGE];

/** A label's image is this and the place it names: one image a place. */
export const LABEL_IMAGE = 'recording-trail-label:';
/** The room every pin's and label's image has round its shape for the shadow, in CSS pixels. */
export const PIN_SHADOW_ROOM_PX = 15;

const fetchImages = retryingImport(() => import('./trail-pin-images'));
let images: typeof PinImages | null = null;

/** Fetches the pins' drawings ahead of the ride they are for. */
export async function loadTrailPins(): Promise<typeof PinImages> {
  images ??= await fetchImages();
  return images;
}

/**
 * Gives the map the pin or the label `id`, if it is one and the map lacks it: on first use, and
 * after a basemap switch brings a style without them. At once when the drawings are here; else the
 * map draws the points as they arrive, or, never fetched, shows the line without them.
 */
export function addTrailPin(map: MapLibreMap, id: string): void {
  if (!(PINS.includes(id) || id.startsWith(LABEL_IMAGE)) || map.hasImage(id)) return;
  if (images) {
    images.drawTrailPin(map, id);
    return;
  }
  // A map taken off meanwhile has no style left to give it to.
  let isMapGone = false;
  const handleRemove = () => {
    isMapGone = true;
  };
  map.once('remove', handleRemove);
  loadTrailPins()
    .then(({ drawTrailPin }) => {
      map.off('remove', handleRemove);
      if (!isMapGone) drawTrailPin(map, id);
    })
    .catch((error: unknown) => {
      console.warn("The recording's pins could not be drawn on the map.", error);
    });
}

/** Gives the map every pin it lacks. */
export const addTrailPins = (map: MapLibreMap): void => {
  for (const id of PINS) addTrailPin(map, id);
};

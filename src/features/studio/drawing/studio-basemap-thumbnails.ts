import { BASEMAP_THUMBNAILS } from '@/features/routes/map/basemap-thumbnails';

import satellite from './basemap-thumbnails/satellite.webp';
import terrain from './basemap-thumbnails/terrain.webp';
import warm from './basemap-thumbnails/warm.webp';

/**
 * The Map Style card's pictures in the studio: the public map's, then the studio's own, cropped as
 * they are. Apart from studio-basemaps.ts, which Node's unit checks import and which cannot import
 * a picture.
 */
export const STUDIO_BASEMAP_THUMBNAILS: Readonly<Record<string, string>> = {
  ...BASEMAP_THUMBNAILS,
  warm,
  terrain,
  satellite,
};

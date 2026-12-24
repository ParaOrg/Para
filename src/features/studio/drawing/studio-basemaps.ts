import {
  BASEMAPS,
  COLOUR,
  MONOCHROME,
  type Basemap,
  type Elevation,
  type Imagery,
} from '@/features/routes/map/basemap';

import { warmStyle } from './warm';

/*
 * Only the studio has Warm, Satellite and Terrain: yellow main roads, a photo and the
 * ground's shape help trace a route, and commuters keep the drawn maps. Kept here so
 * Warm's palette and the others' hosts never reach the public page
 * (scripts/checks/check-build.mjs proves no studio module does).
 */

/** Where the studio keeps the map style picked in it, apart from the public map's. */
export const STUDIO_BASEMAP_KEY = 'para.studio.basemap.v1';

/** Monochrome's drawing in the owner's warm palette (warm.ts). */
const WARM: Basemap = {
  id: 'warm',
  label: 'Warm',
  url: MONOCHROME.url,
  dressing: (style) => warmStyle(MONOCHROME.dressing(style)),
  storageKey: STUDIO_BASEMAP_KEY,
};

/*
 * Esri's World Imagery, sharp to z19 over Metro Manila, is the one
 * street-level photo with no key to ask for. Going live needs Esri's free
 * developer key (ArcGIS Location Platform: 2M tiles a month free), which one
 * editor stays far inside.
 */
const ESRI_WORLD_IMAGERY: Imagery = {
  tiles:
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
  // Positron's street and place names over the photo, so one road can be told
  // from the next.
  isLabelled: true,
};

/*
 * AWS's open Terrain Tiles (Mapzen's Terrarium encoding): no key, global to
 * z15, SRTM's 30 m over the Philippines. OpenFreeMap has no elevation.
 */
const AWS_TERRAIN_TILES: Elevation = {
  tiles: 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',
  maxzoom: 15,
  attribution:
    '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">Terrain Tiles</a>',
};

/**
 * Warm, the studio's default as it is the first (basemap.ts, readBasemap), then the public map's
 * designs, Terrain (Colour with the hills) and Satellite.
 */
export const STUDIO_BASEMAPS: readonly Basemap[] = [
  WARM,
  ...BASEMAPS,
  { ...COLOUR, id: 'terrain', label: 'Terrain', elevation: AWS_TERRAIN_TILES },
  { id: 'satellite', label: 'Satellite', url: MONOCHROME.url, imagery: ESRI_WORLD_IMAGERY },
];

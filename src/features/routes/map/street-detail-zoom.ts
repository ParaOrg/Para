import { zoomForScale } from '@/shared/utils/geo';

import { SCALE_RULE_LAT } from './saved-hotspots-labels';

/*
 * Where the map's street detail starts: the building shapes (monochrome-buildings.ts) and the
 * everyday establishments (establishment-kinds.ts, tier 3; the places from Para's own files,
 * establishment-cell-layer.ts). Further out the map names the streets, the roads and the areas,
 * and the places directions are given by; the shops, the houses and the rest would bury them.
 */

/**
 * The scale bar (MapLibre's, 100 px wide) shows the largest round length its 100 px cover: 100 m
 * while they cover 100 m or more, 50 m once they cover less, down to 50 m, then 30 m.
 */
const LAST_HUNDRED_METRE_SCALE_M = 100;

/**
 * The zoom where the scale bar first reads 50 m over Metro Manila: 16.21, where its 100 px cover
 * 100 m (zoomForScale). It reads 50 m from here to z17.21, and 200 m from z14.62 to z15.21.
 */
export const STREET_DETAIL_ZOOM = zoomForScale(LAST_HUNDRED_METRE_SCALE_M, SCALE_RULE_LAT);

/** How far in past STREET_DETAIL_ZOOM a building comes in, so the shapes fade in, not pop. */
export const STREET_DETAIL_FADE = 0.5;

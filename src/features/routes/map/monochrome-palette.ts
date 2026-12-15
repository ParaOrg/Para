import type { LayerSpecification } from 'maplibre-gl';

import { MONOCHROME_LEAN, MONOCHROME_PAINT } from '@/design-system/foundation/monochrome-colours';

import { hueOf, recolouredLayer, type Recolour } from './recolour';

/*
 * Monochrome's palette on Positron's own layers (monochrome.ts). Positron's grays lean warm,
 * toward beige; here every gray turns to the brand's hue at a small saturation (MONOCHROME_LEAN)
 * and keeps its lightness, so white stays white. A colour with a hue of its own (the water's blue
 * names) is not a gray, and is left as it is. Then the layers the palette names (the ground, the
 * water, the parks, the road edges, the railways) take its colours. The layers Monochrome adds,
 * and the paint it gives Positron's buildings and streets, are drawn in MONOCHROME_PAINT already.
 */

const LEAN_HUE = hueOf(MONOCHROME_LEAN.brand);
/**
 * Above this chroma, a colour is a colour, not a gray. Chroma, not HSL's saturation, which runs
 * high near white: Positron's warm halo #f8f4f0 is 36 saturated but 3 in chroma. Positron's grays
 * reach 8, the blue names 21.
 */
const GRAY_CHROMA = 10;

/** HSL's chroma, 0 to 100: how far a colour is from a gray of its lightness. */
const chroma = (c: { saturation: number; lightness: number }): number =>
  c.saturation * (1 - Math.abs((2 * c.lightness) / 100 - 1));

/** A gray turned to the brand's hue at Monochrome's lean; any other colour as it is. */
const toBrandGray: Recolour = (c) =>
  chroma(c) > GRAY_CHROMA ? c : { ...c, hue: LEAN_HUE, saturation: MONOCHROME_LEAN.saturation };

const LAND = MONOCHROME_PAINT['Paint/basemap-land'];
const WATER = MONOCHROME_PAINT['Paint/basemap-water'];
const ROAD_EDGE = MONOCHROME_PAINT['Paint/basemap-road-edge'];
const RAIL = MONOCHROME_PAINT['Paint/basemap-rail'];

/** Positron's layers the palette names, by id, and the colour each of their properties takes. */
const NAMED = new Map<string, Readonly<Record<string, string>>>([
  ['background', { 'background-color': LAND }],
  ['road_area_pier', { 'fill-color': LAND }],
  ['road_pier', { 'line-color': LAND }],
  ['landuse_residential', { 'fill-color': MONOCHROME_PAINT['Paint/basemap-residential'] }],
  ['park', { 'fill-color': MONOCHROME_PAINT['Paint/basemap-park'] }],
  ['landcover_wood', { 'fill-color': MONOCHROME_PAINT['Paint/basemap-wood'] }],
  ['water', { 'fill-color': WATER }],
  ['waterway', { 'line-color': WATER }],
  ['highway_major_casing', { 'line-color': ROAD_EDGE }],
  ['highway_motorway_casing', { 'line-color': ROAD_EDGE }],
  ['tunnel_motorway_casing', { 'line-color': ROAD_EDGE }],
  ['tunnel_motorway_inner', { 'line-color': MONOCHROME_PAINT['Paint/basemap-tunnel'] }],
  ['railway', { 'line-color': RAIL }],
  ['railway_transit', { 'line-color': RAIL }],
  ['railway_service', { 'line-color': RAIL }],
]);

/** One of Positron's layers in Monochrome's palette: its grays leaned, then the palette's own. Pure. */
export function inMonochromePalette(l: LayerSpecification): LayerSpecification {
  const leaned = recolouredLayer(l, toBrandGray);
  const named = NAMED.get(l.id);
  if (!named || !('paint' in leaned)) return leaned;
  const paint = Object.fromEntries([
    ...Object.entries(leaned.paint ?? {}),
    ...Object.entries(named),
  ]);
  return { ...leaned, paint };
}

import type {
  ExpressionSpecification,
  FilterSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl';

import { BASEMAP_COLOURS } from '@/design-system/foundation/basemap-colours';

/*
 * Monochrome's own place and road names in the map's label tiers (Figma, "Proposal: Label
 * hierarchy", its tier table). Tier 1 is the cities, sized by rank; tier 3 the districts,
 * barangays and main roads, in spaced capitals; tier 5 the streets and the puroks. Tiers 2 and 4
 * are the landmarks and the establishments (landmark-markers.ts, establishments.ts). Positron
 * already stacks these layers so the higher tier is placed first where two names meet; here each
 * gets its zooms, its look and, inside it, its order (`symbol-sort-key`: the lower goes first).
 * Done to Monochrome's style by basemap-names.ts.
 *
 * Noto Sans, the one family the glyph server holds (Regular, Bold and Italic): the cities' and the
 * areas' SemiBold is drawn Bold, the nearer weight, so they stay the top tier. The roads' names are
 * in Medium (Figma, "Proposal: Wide roads and name weight"), drawn Regular one pixel larger, which
 * reads as near to Medium as the glyph server comes. The sizes have no token; a map style value is
 * not CSS, so they are named here.
 */

const BOLD = ['Noto Sans Bold'];
const MEDIUM_STAND_IN = ['Noto Sans Regular'];
const HALO = BASEMAP_COLOURS['Map/Label/halo'];

/** OpenMapTiles' rank, 1 the most important; a place without one goes last. */
const RANK: ExpressionSpecification = ['coalesce', ['get', 'rank'], 99];
const CLASS: ExpressionSpecification = ['get', 'class'];
const fromZoom = (zoom: number): ExpressionSpecification => ['>=', ['zoom'], zoom];

/** A city this important or more (Quezon City is 7) is named in the larger size. */
const LARGE_CITY_RANK = 10;
const LARGE_CITY_SIZE = 20;
const CITY_SIZE = 17;
const AREA_SIZE = 13;
const SMALL_PLACE_SIZE = 11;
const MAIN_ROAD_SIZE = 12;
const STREET_SIZE = 11;

/** What a design's name layer becomes: its zooms, a filter in place of its own, its look. */
export interface NameTier {
  minzoom: number;
  maxzoom?: number;
  filter?: FilterSpecification;
  layout: NonNullable<SymbolLayerSpecification['layout']>;
  paint: NonNullable<SymbolLayerSpecification['paint']>;
}

/** An area's name: bold spaced capitals on the map's halo, a district's or a barangay's 13 px. */
const areaLook = (size: ExpressionSpecification | number): Pick<NameTier, 'layout' | 'paint'> => ({
  layout: {
    'text-font': BOLD,
    'text-size': size,
    'text-transform': 'uppercase',
    'text-letter-spacing': 0.18,
    'symbol-sort-key': RANK,
  },
  paint: {
    'text-color': BASEMAP_COLOURS['Map/Label/District/content'],
    'text-halo-color': HALO,
    'text-halo-width': 1.5,
  },
});

/** Tier 1: from z8, gone from z15, where the city is all around. */
const CITY: NameTier = {
  minzoom: 8,
  maxzoom: 15,
  layout: {
    'text-font': BOLD,
    'text-size': ['case', ['<=', RANK, LARGE_CITY_RANK], LARGE_CITY_SIZE, CITY_SIZE],
    'symbol-sort-key': RANK,
  },
  paint: { 'text-halo-color': HALO, 'text-halo-width': 2 },
};

/** A road name's look: spaced capitals on the map's halo, the `first` classes placed first. */
const roadLook = (
  size: number,
  spacing: number,
  colour: string,
  first: string[],
): Pick<NameTier, 'layout' | 'paint'> => ({
  layout: {
    'text-font': MEDIUM_STAND_IN,
    'text-size': size,
    'text-transform': 'uppercase',
    'text-letter-spacing': spacing,
    'symbol-sort-key': ['match', CLASS, first, 0, 1],
  },
  paint: { 'text-color': colour, 'text-halo-color': HALO, 'text-halo-width': 1.5 },
});

/** Positron's name layers by their ids, as the tier table places them. */
export const NAME_TIERS: Record<string, NameTier> = {
  label_city: CITY,
  label_city_capital: CITY,
  label_town: CITY,
  // Tier 3, and tier 5 below: a district from z11 if it is among the biggest (Cubao is 13,
  // Diliman 14), every one from z13; a barangay (OSM's quarter) from z14. Every other place this
  // layer names (a purok, a hamlet, a locality, an island, a province) is tier 5, from z16; the
  // classes the other layers name, none.
  label_other: {
    minzoom: 11,
    filter: [
      'match',
      CLASS,
      'suburb',
      ['any', fromZoom(13), ['<=', RANK, 14]],
      'quarter',
      fromZoom(14),
      ['city', 'continent', 'country', 'state', 'town', 'village'],
      false,
      fromZoom(16),
    ],
    ...areaLook(['match', CLASS, ['suburb', 'quarter'], AREA_SIZE, SMALL_PLACE_SIZE]),
  },
  // Tier 3: a village is a barangay out of town, so from z14 as one.
  label_village: { minzoom: 14, ...areaLook(AREA_SIZE) },
  // Tier 3: motorways and trunks from z12, primary and secondary roads from z13.
  'highway-name-major': {
    minzoom: 12,
    filter: [
      'match',
      CLASS,
      ['motorway', 'trunk'],
      true,
      ['primary', 'secondary'],
      fromZoom(13),
      false,
    ],
    ...roadLook(MAIN_ROAD_SIZE, 0.1, BASEMAP_COLOURS['Map/Label/Street/content-major'], [
      'motorway',
      'trunk',
    ]),
  },
  // Tier 5: tertiary roads from z15, the streets from z16.
  'highway-name-minor': {
    minzoom: 15,
    filter: [
      'all',
      ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
      ['match', CLASS, 'tertiary', true, ['minor', 'service', 'track'], fromZoom(16), false],
    ],
    ...roadLook(STREET_SIZE, 0.08, BASEMAP_COLOURS['Map/Label/Street/content-minor'], ['tertiary']),
  },
};

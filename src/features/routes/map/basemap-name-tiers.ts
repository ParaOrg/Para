import type {
  ExpressionSpecification,
  FilterSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl';

import { BASEMAP_COLOURS } from '@/design-system/foundation/basemap-colours';

import { MAP_FONTS } from './map-fonts';
import { withoutNumberedBarangays } from './numbered-barangays';

/*
 * Monochrome's own place and road names in the map's label tiers (Figma, "Proposal: Label
 * hierarchy", its tier table): tier 1 the cities, by rank; tier 3 the districts, barangays and
 * main roads, in spaced capitals; tier 5 the streets and the puroks. Tiers 2 and 4 are the
 * landmarks and the establishments (landmark-markers.ts, establishments.ts). Each gets its zooms,
 * its look and its order within (`symbol-sort-key`, the lower first); basemap-names.ts applies them
 * and puts the road names over the areas'. In Livvic (map-fonts.ts): the cities and areas
 * SemiBold, the top tiers; the roads Medium (Figma, "Proposal: Wide roads and name weight"), a
 * pixel larger than the design. A map style value is not CSS, so the sizes are named here.
 */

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
    'text-font': MAP_FONTS.semiBold,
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
    'text-font': MAP_FONTS.semiBold,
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
    'text-font': MAP_FONTS.medium,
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
  // Diliman 14), every one from z13; a barangay (OSM's quarter) from z15, unless it is only a
  // number (numbered-barangays.ts). Every other place this layer names (a purok, a hamlet, an
  // island) is tier 5, from z16; the classes the other layers name, none.
  label_other: {
    minzoom: 11,
    filter: withoutNumberedBarangays([
      'match',
      CLASS,
      'suburb',
      ['any', fromZoom(13), ['<=', RANK, 14]],
      'quarter',
      fromZoom(15),
      ['city', 'continent', 'country', 'state', 'town', 'village'],
      false,
      fromZoom(16),
    ]),
    ...areaLook(['match', CLASS, ['suburb', 'quarter'], AREA_SIZE, SMALL_PLACE_SIZE]),
  },
  // Tier 3: a village is a barangay out of town, so from z15 as one.
  label_village: {
    minzoom: 15,
    filter: withoutNumberedBarangays(['==', CLASS, 'village']),
    ...areaLook(AREA_SIZE),
  },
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
  // Tier 5: tertiary roads from z14, the streets from z15.
  'highway-name-minor': {
    minzoom: 14,
    filter: [
      'all',
      ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
      ['match', CLASS, 'tertiary', true, ['minor', 'service', 'track'], fromZoom(15), false],
    ],
    ...roadLook(STREET_SIZE, 0.08, BASEMAP_COLOURS['Map/Label/Street/content-minor'], ['tertiary']),
  },
};

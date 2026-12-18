import type {
  ExpressionSpecification,
  FilterSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl';

import { BASEMAP_COLOURS } from '@/design-system/foundation/basemap-colours';

import { MAP_FONTS } from './map-fonts';

/*
 * The looks of Monochrome's own names in the label tiers (basemap-name-tiers.ts), in Livvic
 * (map-fonts.ts): the cities and the areas in SemiBold, the top tiers; the roads in Medium (Figma,
 * "Proposal: Wide roads and name weight"), a pixel larger than the design. A map style value is
 * not CSS, so the sizes have no token and are named here.
 */

const HALO = BASEMAP_COLOURS['Map/Label/halo'];

/** OpenMapTiles' rank, 1 the most important; a place without one goes last. */
export const RANK: ExpressionSpecification = ['coalesce', ['get', 'rank'], 99];
export const CLASS: ExpressionSpecification = ['get', 'class'];
export const fromZoom = (zoom: number): ExpressionSpecification => ['>=', ['zoom'], zoom];

/** A city this important or more (Quezon City is 7) is named in the larger size. */
const LARGE_CITY_RANK = 10;
const LARGE_CITY_SIZE = 20;
const CITY_SIZE = 17;
export const AREA_SIZE = 13;
export const SMALL_PLACE_SIZE = 11;
export const MAIN_ROAD_SIZE = 12;
export const STREET_SIZE = 11;

/** What a design's name layer becomes: its zooms, a filter in place of its own, its look. */
export interface NameTier {
  minzoom: number;
  maxzoom?: number;
  filter?: FilterSpecification;
  layout: NonNullable<SymbolLayerSpecification['layout']>;
  paint: NonNullable<SymbolLayerSpecification['paint']>;
}

type NameLook = Pick<NameTier, 'layout' | 'paint'>;

/** An area's name: bold spaced capitals on the map's halo, a district's or a barangay's 13 px. */
export const areaLook = (size: ExpressionSpecification | number): NameLook => ({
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
export const CITY: NameTier = {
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
export const roadLook = (
  size: number,
  spacing: number,
  colour: string,
  first: string[],
): NameLook => ({
  layout: {
    'text-font': MAP_FONTS.medium,
    'text-size': size,
    'text-transform': 'uppercase',
    'text-letter-spacing': spacing,
    'symbol-sort-key': ['match', CLASS, first, 0, 1],
  },
  paint: { 'text-color': colour, 'text-halo-color': HALO, 'text-halo-width': 1.5 },
});

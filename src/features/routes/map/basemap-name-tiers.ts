import { BASEMAP_COLOURS } from '@/design-system/foundation/basemap-colours';

import {
  AREA_SIZE,
  CITY,
  CLASS,
  MAIN_ROAD_SIZE,
  RANK,
  SMALL_PLACE_SIZE,
  STREET_SIZE,
  areaLook,
  fromZoom,
  roadLook,
  type NameTier,
} from './basemap-name-looks';
import { withoutNumberedBarangays } from './numbered-barangays';

/*
 * Monochrome's own place and road names in the map's label tiers (Figma, "Proposal: Label
 * hierarchy", its tier table): tier 1 the cities, by rank; tier 3 the districts, barangays and
 * main roads, in spaced capitals; tier 5 the streets and the puroks. Tiers 2 and 4 are the
 * landmarks and the establishments (landmark-markers.ts, establishments.ts). Each gets its zooms,
 * its look (basemap-name-looks.ts) and its order within (`symbol-sort-key`, the lower first).
 * basemap-names.ts applies them, the barangays split from the districts and put under the streets.
 */

/**
 * The barangays and smaller places Positron's `label_other` names, in a layer of their own
 * (basemap-names.ts) so they can sit under the street names while the districts keep their place.
 */
export const BARANGAY_NAMES = 'label_barangays';

/** Positron's name layers by their ids, and the barangays' own, as the tier table places them. */
export const NAME_TIERS: Record<string, NameTier> = {
  label_city: CITY,
  label_city_capital: CITY,
  label_town: CITY,
  // Tier 3: a district from z11 if it is among the biggest (Cubao is 13, Diliman 14), every one
  // from z13.
  label_other: {
    minzoom: 11,
    filter: ['all', ['==', CLASS, 'suburb'], ['any', fromZoom(13), ['<=', RANK, 14]]],
    ...areaLook(AREA_SIZE),
  },
  // Tier 3: a barangay (OSM's quarter) from z15, unless it is only a number
  // (numbered-barangays.ts). Every other place `label_other` names (a purok, a hamlet, an island)
  // is tier 5, from z16; the districts, and the classes the other layers name, none.
  [BARANGAY_NAMES]: {
    minzoom: 15,
    filter: withoutNumberedBarangays([
      'match',
      CLASS,
      'quarter',
      true,
      ['city', 'continent', 'country', 'state', 'suburb', 'town', 'village'],
      false,
      fromZoom(16),
    ]),
    ...areaLook(['match', CLASS, 'quarter', AREA_SIZE, SMALL_PLACE_SIZE]),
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

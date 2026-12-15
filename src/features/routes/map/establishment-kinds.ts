import type { EstablishmentFamily } from './establishment-families';
import { ESTABLISHMENT_IMAGE_PREFIX } from './establishment-loader';
import { STREET_DETAIL_ZOOM } from './street-detail-zoom';

/*
 * The establishments the map draws from the basemap's own places (OpenMapTiles' `poi` layer, in
 * every design's tiles): which places, in which family, with which glyph, from which zoom. The
 * pattern is Apple Maps' (the owner's baseline, 2026-11-22): a round marker in the family's colour
 * with a white glyph, named from the zoom it first shows (TIER_ZOOM), the big places before the
 * small shops, and collisions thinning the rest: a big place keeps its marker where its name does
 * not fit, and an everyday place shows only named, with room around it (establishment-spacing.ts).
 * The look is a placeholder until the owner's Figma: the colours are tokens (Map/Establishment/…,
 * establishment-families.ts), the glyphs Maki's and Temaki's (establishment-icons/, both CC0).
 * Like the layers, this is in the establishments' own chunk: none of it is in the opening code.
 *
 * Pawnshops, remittance and bayad centers are not in the basemap's tiles (OpenMapTiles has no
 * class for them): they come with Para's own establishments file.
 */

/** The glyph's file name, without `.svg`, in establishment-icons/maki/ or, for the ATM and the remittance centre, temaki/. */
export type EstablishmentGlyph =
  | 'restaurant'
  | 'fast-food'
  | 'cafe'
  | 'shop'
  | 'grocery'
  | 'convenience'
  | 'atm'
  | 'bank'
  | 'pharmacy'
  | 'hospital'
  | 'doctor'
  | 'dentist'
  | 'college'
  | 'school'
  | 'fuel'
  | 'laundry'
  | 'lodging'
  | 'toilet'
  | 'police'
  | 'jewelry-store'
  | 'money-hand'
  | 'bus'
  | 'park'
  | 'airport';

/**
 * 0: the malls; 1: the other big places directions name; 2: schools, markets, police and fuel (a
 * jeepney landmark); 3: the street detail, the shops, banks, ATMs, pharmacies, eateries and the
 * rest. In the label tiers (place-name-looks.ts), 0 is tier 2, 1 and 2 are tier 4, and 3 is tier 5.
 */
export type EstablishmentTier = 0 | 1 | 2 | 3;

export interface EstablishmentKind {
  glyph: EstablishmentGlyph;
  family: EstablishmentFamily;
  tier: EstablishmentTier;
  /** The tiles' `class` values that are this kind; a kind has these or `subclasses`, never both. */
  classes?: readonly string[];
  /** The tiles' `subclass` values (the OSM tag's own value) that are this kind. */
  subclasses?: readonly string[];
}

/**
 * Every kind, none overlapping another: a class named here has no subclass that another kind
 * names. The tiles' classes are OpenMapTiles' (layers/poi/poi.yaml): `hospital` holds clinics and
 * nursing homes, `shop` the chemist, the convenience store and the mall, `grocery` the supermarket
 * and the department store, so those are matched by subclass.
 */
export const ESTABLISHMENT_KINDS: readonly EstablishmentKind[] = [
  { glyph: 'shop', family: 'shopping', tier: 0, subclasses: ['mall'] },
  { glyph: 'shop', family: 'shopping', tier: 1, subclasses: ['department_store'] },
  { glyph: 'hospital', family: 'health', tier: 1, subclasses: ['hospital'] },
  { glyph: 'college', family: 'education', tier: 1, classes: ['college'] },
  { glyph: 'grocery', family: 'shopping', tier: 2, subclasses: ['supermarket'] },
  { glyph: 'school', family: 'education', tier: 2, classes: ['school'] },
  { glyph: 'police', family: 'safety', tier: 2, classes: ['police'] },
  { glyph: 'fuel', family: 'transport', tier: 2, subclasses: ['fuel'] },
  { glyph: 'convenience', family: 'shopping', tier: 3, subclasses: ['convenience', 'general'] },
  { glyph: 'atm', family: 'money', tier: 3, classes: ['atm'] },
  { glyph: 'bank', family: 'money', tier: 3, classes: ['bank'] },
  { glyph: 'pharmacy', family: 'health', tier: 3, classes: ['pharmacy'] },
  { glyph: 'pharmacy', family: 'health', tier: 3, subclasses: ['chemist'] },
  { glyph: 'restaurant', family: 'food', tier: 3, classes: ['restaurant'] },
  { glyph: 'fast-food', family: 'food', tier: 3, classes: ['fast_food'] },
  { glyph: 'cafe', family: 'food', tier: 3, classes: ['cafe'] },
  { glyph: 'doctor', family: 'health', tier: 3, subclasses: ['clinic', 'doctors'] },
  { glyph: 'dentist', family: 'health', tier: 3, classes: ['dentist'] },
  { glyph: 'laundry', family: 'services', tier: 3, classes: ['laundry'] },
  { glyph: 'toilet', family: 'services', tier: 3, classes: ['toilets'] },
];

/**
 * The places the basemap's tiles lack, drawn from Para's own establishment files (E3b,
 * establishment-extra.ts): pawnshops by a jewel, the pawn they mostly take, and remittance and
 * bayad centers by money in hand. Both are money.
 */
export const EXTRA_KIND_GLYPH = { pawnshop: 'jewelry-store', remittance: 'money-hand' } as const;
export const EXTRA_FAMILY: EstablishmentFamily = 'money';

/** OpenStreetMap's jeepney, UV and bus terminals (terminal-markers.ts): a bus, in transport's colour. */
export const TERMINAL_GLYPH = 'bus' satisfies EstablishmentGlyph;
export const TERMINAL_FAMILY: EstablishmentFamily = 'transport';

/**
 * The glyphs only Overture's places use, none of the basemap's kinds: a place to stay, by Maki's
 * lodging. Its family is a placeholder until the owner picks one.
 */
export const OVERTURE_ONLY_GLYPH_FAMILY: Partial<Record<EstablishmentGlyph, EstablishmentFamily>> =
  {
    lodging: 'services',
  };

/** The glyphs only the map's landmarks use (landmark-kinds.ts): a big park, and the airport. */
export const LANDMARK_ONLY_GLYPH_FAMILY: Partial<Record<EstablishmentGlyph, EstablishmentFamily>> =
  {
    park: 'park',
    airport: 'transport',
  };

/**
 * Where a mall first shows, with its name: a district's landmark, from as far out as the
 * basemap's tiles allow, since they hold no mall below z14.
 */
export const MALL_ZOOM = 14;

/** Where a tier's marker first shows, with its name beside it; tier 3 with the street detail. */
export const TIER_ZOOM = { 0: MALL_ZOOM, 1: 14, 2: 15, 3: STREET_DETAIL_ZOOM };

/**
 * Where a terminal's name joins its marker: a zoom past a school's or a market's (tier 2). Its
 * marker comes with the hotspots' names and pins (terminal-markers.ts, TERMINAL_MARKER_ZOOM): a
 * terminal is transit, not an establishment, so it keeps its own step.
 */
export const TERMINAL_NAME_ZOOM = TIER_ZOOM[2] + 1;

export function establishmentImageOf(glyph: EstablishmentGlyph): string {
  return `${ESTABLISHMENT_IMAGE_PREFIX}${glyph}`;
}

/** The family a glyph's marker is coloured by: each glyph belongs to one. */
export function familyOfGlyph(glyph: EstablishmentGlyph): EstablishmentFamily | null {
  if (Object.values(EXTRA_KIND_GLYPH).some((extra) => extra === glyph)) return EXTRA_FAMILY;
  if (glyph === TERMINAL_GLYPH) return TERMINAL_FAMILY;
  const overtureOnly = OVERTURE_ONLY_GLYPH_FAMILY[glyph];
  if (overtureOnly) return overtureOnly;
  const landmarkOnly = LANDMARK_ONLY_GLYPH_FAMILY[glyph];
  if (landmarkOnly) return landmarkOnly;
  return ESTABLISHMENT_KINDS.find((kind) => kind.glyph === glyph)?.family ?? null;
}

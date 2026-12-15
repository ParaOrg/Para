import type { SymbolLayerSpecification } from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';

/*
 * How the map's label tiers (Figma, "Proposal: Label hierarchy", its tier table) draw a place
 * named beside its marker. Tier 2: the landmarks and the malls, the name either side of the marker.
 * Tier 4: the hospitals, colleges, department stores, schools, markets and police. Tier 5: the
 * shops, banks, eateries and the rest. The cities, districts and roads are tiers 1, 3 and 5 of the
 * design's own names. The name in Medium (Figma, "Proposal: Wide roads and name weight"), drawn
 * Noto Sans Regular one pixel larger, as near to Medium as the glyph server's faces come; the
 * marker scaled from its 20 px (establishment-images.ts, MARKER) to 24, 20 or 16.
 */

/** The label tiers a place named beside its marker is in. */
export type PlaceNameTier = 2 | 4 | 5;

interface PlaceNameSize {
  textSize: number;
  iconSize: number;
}

const SIZES: Record<PlaceNameTier, PlaceNameSize> = {
  2: { textSize: 15, iconSize: 1.2 },
  4: { textSize: 13, iconSize: 1 },
  5: { textSize: 12, iconSize: 0.8 },
};

type SymbolLayout = NonNullable<SymbolLayerSpecification['layout']>;

/** A place's name and marker as its tier draws them, the name beside the marker. */
export function placeNameLayout(tier: PlaceNameTier): SymbolLayout {
  const layout: SymbolLayout = {
    'icon-size': SIZES[tier].iconSize,
    'text-font': ['Noto Sans Regular'],
    'text-size': SIZES[tier].textSize,
    'text-offset': [0.9, 0],
    'text-max-width': 8,
  };
  if (tier === 2) return { ...layout, 'text-variable-anchor': ['left', 'right'] };
  return { ...layout, 'text-anchor': 'left' };
}

/** A place's name on a white halo, so it reads over a road or a building. */
export const PLACE_NAME_HALO = {
  'text-halo-color': MAP_PAINT['Paint/casing'],
  'text-halo-width': 1.5,
} as const;

import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';

import { NAME_TIERS } from './basemap-name-tiers';

/*
 * Monochrome's own place and road names put in the label tiers (basemap-name-tiers.ts). In the
 * lazy dressings' chunk (lazy-dressings.ts), fetched beside the opening style and awaited before
 * the map is made with it (dressings-loader.ts), so the first names drawn are already in their
 * tiers and laid out once; none of it is in the page's opening code.
 */

/**
 * Positron's district and barangay names. MapLibre places the top layer's names first, and
 * Positron stacks these over its road names, so a barangay's name would take the place of the
 * street it sits on. A commuter steers by the streets, as Google's and Apple's maps have them:
 * these go under the street names (STREET_NAMES), over the footpaths', the cities still on top.
 */
const AREA_NAMES: ReadonlySet<string> = new Set(['label_other', 'label_village']);
const STREET_NAMES = 'highway-name-minor';

/** `layers` with the area names moved under the street names; as they are without those. */
function areasUnderStreets(layers: readonly LayerSpecification[]): LayerSpecification[] {
  const rest = layers.filter((layer) => !AREA_NAMES.has(layer.id));
  const streets = rest.findIndex((layer) => layer.id === STREET_NAMES);
  if (streets < 0) return [...layers];
  const areas = layers.filter((layer) => AREA_NAMES.has(layer.id));
  return [...rest.slice(0, streets), ...areas, ...rest.slice(streets)];
}

/**
 * Monochrome's style with its name layers in their tiers, its area names under its street names;
 * every other layer as it is. Pure. Only Monochrome's dressing calls it: the studio's Satellite
 * paints Positron's names for a photo.
 */
export function withNameTiers(style: StyleSpecification): StyleSpecification {
  const tiered = style.layers.map((layer): LayerSpecification => {
    const tier = NAME_TIERS[layer.id];
    if (!tier || layer.type !== 'symbol') return layer;
    const { layout, paint, ...zoomsAndFilter } = tier;
    return {
      ...layer,
      ...zoomsAndFilter,
      layout: { ...layer.layout, ...layout },
      paint: { ...layer.paint, ...paint },
    };
  });
  return { ...style, layers: areasUnderStreets(tiered) };
}

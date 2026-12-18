import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';

import { BARANGAY_NAMES, NAME_TIERS } from './basemap-name-tiers';

/*
 * Monochrome's own place and road names put in the label tiers (basemap-name-tiers.ts). In the
 * lazy dressings' chunk (lazy-dressings.ts), fetched beside the opening style and awaited before
 * the map is made with it (dressings-loader.ts), so the first names drawn are already in their
 * tiers and laid out once; none of it is in the page's opening code.
 */

/**
 * MapLibre places the top layer's names first, and Positron stacks its place names over its road
 * names, so a barangay's name would take the place of the street it sits on. A commuter steers by
 * the streets, as Google's and Apple's maps have them: the barangays (copied out of PLACE_NAMES
 * as BARANGAY_NAMES) and the villages go under the street names, over the footpaths'. The
 * districts stay in PLACE_NAMES, where Positron has it, and the cities stay on top.
 */
const PLACE_NAMES = 'label_other';
const VILLAGE_NAMES = 'label_village';
const STREET_NAMES = 'highway-name-minor';

/** `layers` with the barangay and village names under the street names; as they are without those. */
function barangaysUnderStreets(layers: readonly LayerSpecification[]): LayerSpecification[] {
  const places = layers.find((layer) => layer.id === PLACE_NAMES);
  const rest = layers.filter((layer) => layer.id !== VILLAGE_NAMES);
  const streets = rest.findIndex((layer) => layer.id === STREET_NAMES);
  if (!places || streets < 0) return [...layers];
  const villages = layers.filter((layer) => layer.id === VILLAGE_NAMES);
  const barangays: LayerSpecification = { ...places, id: BARANGAY_NAMES };
  return [...rest.slice(0, streets), barangays, ...villages, ...rest.slice(streets)];
}

/**
 * Monochrome's style with its name layers in their tiers, its barangay names under its street
 * names; every other layer as it is. Pure. Only Monochrome's dressing calls it: the studio's
 * Satellite paints Positron's names for a photo.
 */
export function withNameTiers(style: StyleSpecification): StyleSpecification {
  const layers = barangaysUnderStreets(style.layers).map((layer): LayerSpecification => {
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
  return { ...style, layers };
}

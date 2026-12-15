import type { StyleSpecification } from 'maplibre-gl';

import { NAME_TIERS } from './basemap-name-tiers';

/*
 * Monochrome's own place and road names put in the label tiers (basemap-name-tiers.ts). In the
 * lazy dressings' chunk (lazy-dressings.ts), fetched beside the opening style and awaited before
 * the map is made with it (dressings-loader.ts), so the first names drawn are already in their
 * tiers and laid out once; none of it is in the page's opening code.
 */

/**
 * Monochrome's style with its name layers in their tiers; every other layer as it is. Pure. Only
 * Monochrome's dressing calls it: the studio's Satellite paints Positron's names for a photo.
 */
export function withNameTiers(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    layers: style.layers.map((layer) => {
      const tier = NAME_TIERS[layer.id];
      if (!tier || layer.type !== 'symbol') return layer;
      const { layout, paint, ...zoomsAndFilter } = tier;
      return {
        ...layer,
        ...zoomsAndFilter,
        layout: { ...layer.layout, ...layout },
        paint: { ...layer.paint, ...paint },
      };
    }),
  };
}

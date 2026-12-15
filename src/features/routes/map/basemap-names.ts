import type { MapLibreMap } from 'maplibre-gl';

import { NAME_TIERS } from './basemap-name-tiers';
import { RAIL_STOPS } from './monochrome';

/*
 * Monochrome's own place and road names put in the label tiers (basemap-name-tiers.ts), on the
 * map. Done with the establishments, in their chunk (establishment-drawing.ts), so none of it is in
 * the page's opening code: the names change only where a design shows its Location Labels.
 */

type NameSetters = Pick<
  MapLibreMap,
  'getLayer' | 'setLayerZoomRange' | 'setFilter' | 'setLayoutProperty' | 'setPaintProperty'
>;

const UNCHECKED = { validate: false };

/** What a tier sets on a layer: the rest of its look stays the design's. */
const LAYOUT_SET = [
  'text-font',
  'text-size',
  'text-transform',
  'text-letter-spacing',
  'symbol-sort-key',
] as const;
const PAINT_SET = ['text-color', 'text-halo-color', 'text-halo-width'] as const;

/**
 * Monochrome's names put in their tiers, on the map. Other designs are left as they are: their
 * layers are named otherwise, and the studio's Satellite paints Positron's names for a photo.
 * Unchecked, as the establishments' layers are; the unit checks check them. Setting a value a layer
 * has already changes nothing, so a later `styledata` that calls this again costs only the lookups.
 */
export function tierBasemapNames(map: NameSetters): void {
  if (!map.getLayer(RAIL_STOPS.id)) return;
  for (const [id, tier] of Object.entries(NAME_TIERS)) {
    if (!map.getLayer(id)) continue;
    map.setLayerZoomRange(id, tier.minzoom, tier.maxzoom ?? 24);
    if (tier.filter) map.setFilter(id, tier.filter, UNCHECKED);
    for (const name of LAYOUT_SET)
      if (tier.layout[name] !== undefined)
        map.setLayoutProperty(id, name, tier.layout[name], UNCHECKED);
    for (const name of PAINT_SET)
      if (tier.paint[name] !== undefined)
        map.setPaintProperty(id, name, tier.paint[name], UNCHECKED);
  }
}

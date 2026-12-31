import type { StyleSpecification } from 'maplibre-gl';

import { withNameTiers } from './basemap-names';
import { daylightStyle } from './daylight';

/*
 * The designs' dressings fetched beside the opening style rather than carried in the page's opening
 * code (dressings-loader.ts, its one way in; the contributor page fetches it ahead of that, with its
 * map).
 */

export interface LazyDressings {
  /** Monochrome's place and road names in their label tiers (basemap-names.ts). */
  monochromeNames: (style: StyleSpecification) => StyleSpecification;
  /** Coloured's palette on Liberty (daylight.ts). */
  daylight: (style: StyleSpecification) => StyleSpecification;
}

export const LAZY_DRESSINGS: LazyDressings = {
  monochromeNames: withNameTiers,
  daylight: daylightStyle,
};

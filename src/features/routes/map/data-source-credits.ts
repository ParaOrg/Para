import { mapCredits } from './map-attribution';
import type { MapCredit } from './map-attribution';

/**
 * Overture's credit. The sheet is enough for it, with no word on the public map's opening line: its
 * licences (CDLA-Permissive-2.0, Apache-2.0 with Foursquare's NOTICE) ask that their texts go with
 * the data, which public/data/overture/v1/ does, and none asks for a credit on the map itself.
 * MapLibre's corner gets it from the Overture source (establishment-overture.ts); this row is for
 * the Map Data Source sheet, which takes the corner's place on every page that opens it. Kept out of mapCredits: that file is in the opening code,
 * and the corner must not carry the credit twice.
 */
export const OVERTURE_CREDIT: MapCredit = {
  title: '© Overture Maps Foundation',
  description: 'Eateries, cafés, clinics and schools',
  href: 'https://overturemaps.org',
  isCredit: true,
};

/** The Map Data Source sheet's rows: the map's credits, with Overture's after OpenStreetMap's. */
export function dataSourceCredits(basemapHost: string): readonly MapCredit[] {
  const [para, openStreetMap, ...rest] = mapCredits(basemapHost);
  return [para, openStreetMap, OVERTURE_CREDIT, ...rest];
}

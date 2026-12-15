import type { StyleSpecification } from 'maplibre-gl';

/*
 * Monochrome's names in their label tiers (basemap-names.ts): a chunk of its own, so none of it is
 * in the page's opening code, fetched beside the opening style and awaited before the map is made
 * with it (initialStyle, styleWithCopies), so the first names drawn are in their tiers and laid out
 * once. A failure leaves Positron's names.
 */

let tierNames = (style: StyleSpecification): StyleSpecification => style;
let read: Promise<void> | undefined;

/** Fetches the names' tiers, once a page. */
export function loadNameTiers(): Promise<void> {
  read ??= import('./basemap-names')
    .then((chunk) => {
      tierNames = chunk.withNameTiers;
    })
    .catch((error: unknown) => console.warn('The map could not tier its names.', error));
  return read;
}

/** Monochrome's dressed style with its names in their tiers once loadNameTiers is done. */
export function withLoadedNameTiers(style: StyleSpecification): StyleSpecification {
  return tierNames(style);
}

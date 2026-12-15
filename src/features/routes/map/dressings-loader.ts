import type { StyleSpecification } from 'maplibre-gl';

import type { LazyDressings } from './lazy-dressings';

/*
 * The designs' dressings the page's opening code leaves out (lazy-dressings.ts): Monochrome's names
 * in their label tiers and Coloured's palette. A chunk of their own, fetched beside the opening
 * style and awaited before the map is made with it (initialStyle, styleWithCopies), so the first
 * style drawn is dressed and its names laid out once, and in by the time a design is switched to.
 * A failure leaves those designs as their host serves them.
 */

let loaded: LazyDressings | undefined;
let read: Promise<void> | undefined;

/** Fetches the dressings, once a page. */
export function loadDressings(): Promise<void> {
  read ??= import('./lazy-dressings')
    .then((chunk) => {
      loaded = chunk.LAZY_DRESSINGS;
    })
    .catch((error: unknown) => console.warn('The map could not dress its designs.', error));
  return read;
}

/** `style` with the dressing `name`, once loadDressings is done; as it is before then. */
export function withLazyDressing(
  name: keyof LazyDressings,
  style: StyleSpecification,
): StyleSpecification {
  return loaded ? loaded[name](style) : style;
}

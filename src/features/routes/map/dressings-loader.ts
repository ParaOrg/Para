import type { StyleSpecification } from 'maplibre-gl';

import type { LazyDressings } from './lazy-dressings';

/*
 * The designs' dressings the page's opening code leaves out (lazy-dressings.ts): Monochrome's names
 * in their label tiers and Coloured's palette. A chunk of their own, preloaded by the public map and
 * the studio (basemap-style-early.ts, dressingsPreload) and waited for, up to DRESSINGS_WAIT_MS, before the
 * public map and the studio make their maps (initialStyle): the first style is drawn dressed and
 * its names laid out once. A chunk later than that never holds the map up: the map is made without
 * them, and the next style, a design switch, has them. The contributor page never waits, so a ride
 * started at once is followed. A failure leaves those designs as their host serves them.
 */

/** The longest a map waits for the dressings before it is made without them. */
const DRESSINGS_WAIT_MS = 1500;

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

/** Whether the dressings are here: a style dressed now has them. */
export function areDressingsLoaded(): boolean {
  return loaded !== undefined;
}

/** The dressings fetched, or DRESSINGS_WAIT_MS gone by, whichever comes first. Never rejects. */
export function dressingsInTime(): Promise<void> {
  return Promise.race([
    loadDressings(),
    new Promise<void>((resolve) => setTimeout(resolve, DRESSINGS_WAIT_MS)),
  ]);
}

/** `style` with the dressing `name`, once loadDressings is done; as it is before then. */
export function withLazyDressing(
  name: keyof LazyDressings,
  style: StyleSpecification,
): StyleSpecification {
  return loaded ? loaded[name](style) : style;
}

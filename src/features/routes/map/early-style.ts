/**
 * The opening design's style, asked for by the map's page as it is read: a few lines of plain
 * script in index.html's <head> (scripts/node/vite-plugins/basemap-style-early.ts) ask for the
 * design this device remembers, so the style comes over while the app's much larger script still
 * downloads, and the tiles can be asked for as soon as the map is made. `initialStyle`
 * (basemap.ts) takes the answer once, under EARLY_STYLE, as the one it would have fetched itself.
 *
 * No imports: vite.config.ts reads this file before the `@/` alias exists.
 */

/** Where index.html's script leaves its request: `{ url, style }`, the style read as JSON. */
export const EARLY_STYLE = '__paraStyle';

/**
 * Where the device remembers the design a commuter chose (basemap.ts): on the device only, and
 * only once a commuter has chosen. One who never touches the control leaves the browser's storage
 * empty, which the commuter test asserts and the no-tracking promise relies on; the early script
 * then asks for the default.
 */
export const BASEMAP_STORAGE_KEY = 'para.basemap.v1';

/** The public map's designs by id, the default first: basemap.ts's BASEMAPS, held to it by a unit check. */
export const PUBLIC_BASEMAP_IDS = ['positron', 'liberty', 'fiord'] as const;

/**
 * index.html's request for `url`'s style, taken once: a promise of its JSON (undefined for an
 * answer that is not ok). Null on a page without one, or when it asked for another design.
 */
export function takeEarlyStyle(url: string): Promise<unknown> | null {
  const early: unknown = Reflect.get(globalThis, EARLY_STYLE);
  if (typeof early !== 'object' || early === null) return null;
  Reflect.deleteProperty(globalThis, EARLY_STYLE);
  const style: unknown = Reflect.get(early, 'style');
  return Reflect.get(early, 'url') === url && style instanceof Promise ? style : null;
}

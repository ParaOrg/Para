import type { MapLoadState } from './map-load-state';

/**
 * The map's loader (map-loader-markup.ts): a page's own, drawn by its HTML from the first paint
 * (the public map's index.html), or one a page makes and MapView puts over its map (the
 * studio's). Its words are in its markup, so the page's script carries none of them: MapView
 * only marks the state on it, swaps its line, puts Try again in it and takes it away.
 */
export const MAP_LOADER_ID = 'map-loader';
/** The failure's words, which Try again is described by. */
export const MAP_LOADER_FAILURE_ID = 'map-loader-failure';
/** Where MapView puts Try again (and the studio's diagnostics), under the failure's words. */
export const MAP_LOADER_ACTIONS = '.map-loader-actions';
/** The loader's line, holding its slow words in data-slow until they are due. */
export const MAP_LOADER_LINE = '[data-slow]';

/** How long the loader fades out for before it is taken away (map-loader.css). */
const FADE_OUT_MS = 200;

/** The page's own loader, if its HTML draws one: the public map's does; the contributor page's not. */
export function pageLoader(): HTMLElement | null {
  return document.getElementById(MAP_LOADER_ID);
}

/**
 * Shows `state` on the loader: its line, slow words or the failure in its place (map-loader.css
 * reads `data-state`). Once the map is drawn it fades out and is taken away.
 */
export function showLoadState(loader: HTMLElement, state: MapLoadState): void {
  const line = loader.querySelector<HTMLElement>(MAP_LOADER_LINE);
  // Its text, not a second line shown: a status region reads out a change of its text, once.
  if (state === 'slow' && line?.dataset.slow) line.textContent = line.dataset.slow;
  const isGone = state === 'drawn' || state === 'drawn-slow' || state === 'loaded';
  loader.dataset.state = isGone ? 'gone' : state;
  if (isGone) setTimeout(() => loader.remove(), FADE_OUT_MS);
}

import type { MapLoadState } from './map-load-state';

/**
 * The map's loader (map-loader-markup.ts): a page's own, drawn by its HTML from the first paint
 * (the public map's index.html; the contributor page's own copy goes before MapView is made), or one a page makes and MapView puts over its map (the
 * studio's). Its words are in its markup, so the page's script carries none of them: MapView
 * only marks the state on it, puts Try again in it and takes it away.
 */
export const MAP_LOADER_ID = 'map-loader';
/** The failure's words, which Try again is described by. */
export const MAP_LOADER_FAILURE_ID = 'map-loader-failure';
/** Where MapView puts Try again (and the studio's diagnostics), under the failure's words. */
export const MAP_LOADER_ACTIONS = '.map-loader-actions';
/** The loader's status line, and its slow words, which its stylesheet shows at 8 s by itself. */
const MAP_LOADER_LINE = '.map-loader-line';
const MAP_LOADER_SLOW_WORDS = '.map-loader-slow';

/** How long the loader fades out for before it is taken away (map-loader.css). */
const FADE_OUT_MS = 200;

/** The page's own loader, if it is there: the public map's. The contributor page's goes before its map comes. */
export function pageLoader(): HTMLElement | null {
  return document.getElementById(MAP_LOADER_ID);
}

/**
 * Shows `state` on the loader: map-loader.css reads `data-state` for the failure in the line's
 * place. Slow, the line's text becomes its slow words: a status region's text that changes is
 * read out, where the stylesheet's swap of what is visible often is not. Once the map is drawn it
 * fades out and is taken away; if focus was in it (Try again, after a failure the map got over),
 * it moves to `focusAfter`, the map's canvas, when that takes focus, so it is not dropped to the
 * page's body.
 */
export function showLoadState(
  loader: HTMLElement,
  state: MapLoadState,
  focusAfter?: HTMLElement | null,
): void {
  if (state === 'slow') sayInLine(loader);
  const isGone = state === 'drawn' || state === 'drawn-slow' || state === 'loaded';
  loader.dataset.state = isGone ? 'gone' : state;
  if (!isGone) return;
  if (focusAfter && focusAfter.tabIndex >= 0 && loader.contains(document.activeElement)) {
    focusAfter.focus();
  }
  setTimeout(() => loader.remove(), FADE_OUT_MS);
}

/** The loader's status line says its slow words as its own text, once. */
function sayInLine(loader: HTMLElement): void {
  const line = loader.querySelector(MAP_LOADER_LINE);
  const slowWords = line?.querySelector(MAP_LOADER_SLOW_WORDS)?.textContent;
  if (line && slowWords) line.textContent = slowWords;
}

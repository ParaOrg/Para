import { readFileSync } from 'node:fs';

import type { Plugin } from 'vite';

import {
  mapLoaderMarkup,
  openingLoaderMarkup,
} from '../../../src/features/routes/map/map-loader-markup.ts';

/** Where the root index.html asks for the loader: in its body, beside #root, not in it. */
export const MAP_LOADER_PLACEHOLDER = '<!-- map-loader -->';
/** The same in contribute/index.html, whose loader says "Loading…" and goes with its first screen. */
export const OPENING_LOADER_PLACEHOLDER = '<!-- opening-loader -->';

const LOADERS = [
  { placeholder: MAP_LOADER_PLACEHOLDER, markup: mapLoaderMarkup },
  { placeholder: OPENING_LOADER_PLACEHOLDER, markup: openingLoaderMarkup },
];

const read = (path: string) =>
  readFileSync(new URL(`../../../src/features/routes/map/${path}`, import.meta.url), 'utf8');

/** The stylesheet without its comments, which are for its readers, not the page's. */
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/**
 * The loader, drawn by the page itself from its first paint: index.html's placeholder
 * becomes the loader's markup around its jeepney (map-loader-markup.ts, jeepney.svg), and its
 * stylesheet (map-loader.css) goes inline into the <head>, so the jeepney and its words show
 * while the app's script downloads, and add nothing to it. Beside #root, which React empties as
 * it first renders, so MapView takes the same loader over with no flash. The files are read on
 * each request, so a change to the drawing shows on the next reload in development. A page
 * without a placeholder (the studio's) is left alone.
 */
export function mapLoaderInPage(): Plugin {
  return {
    name: 'para:map-loader',
    transformIndexHtml: {
      // Before Vite's own, which then handles the inline stylesheet as it does index.html's other.
      order: 'pre',
      handler(html) {
        const loader = LOADERS.find(({ placeholder }) => html.includes(placeholder));
        if (!loader) return html;
        return {
          html: html.replace(loader.placeholder, () => loader.markup(read('jeepney.svg'))),
          tags: [
            { tag: 'style', children: withoutComments(read('map-loader.css')), injectTo: 'head' },
          ],
        };
      },
    },
  };
}

import type { Plugin } from 'vite';

import {
  BASEMAP_STORAGE_KEY,
  EARLY_STYLE,
  PUBLIC_BASEMAP_IDS,
} from '../../../src/features/routes/map/early-style.ts';
import { OPENFREEMAP_GLYPHS } from '../../../src/shared/config/basemap-glyphs.ts';

/**
 * The font stacks each design's labels are drawn in at the public map's opening zoom (OPENING_ZOOM,
 * 12.89), as the map draws the design (dressed, labels shown): its place, road and water names and
 * its road shields, Monochrome's names in their label tiers (basemap-names.ts), every one in a
 * Livvic stack (map-fonts.ts). Para's own labels show only nearer in. Each stack's first range,
 * 0-255, holds the Latin letters with their accents (ñ, é); MapLibre asks any other range it needs
 * itself. Held to the designs by a unit check.
 */
export const OPENING_FONTS: Record<(typeof PUBLIC_BASEMAP_IDS)[number], readonly string[]> = {
  positron: [
    'Livvic Medium,Noto Sans Regular',
    'Livvic Medium Italic,Noto Sans Italic',
    'Livvic SemiBold,Noto Sans Bold',
  ],
  liberty: [
    'Livvic Medium,Noto Sans Regular',
    'Livvic Medium Italic,Noto Sans Italic',
    'Livvic SemiBold,Noto Sans Bold',
  ],
  fiord: ['Livvic Medium,Noto Sans Regular', 'Livvic SemiBold,Noto Sans Bold'],
};

/**
 * Where the public map remembers that a commuter hid the basemap's labels (location-labels.ts,
 * the `map` preference): then the opening view has none to draw, and no letters are asked for.
 * Held to location-labels.ts by a unit check.
 */
export const MAP_LABELS_STORAGE_KEY = 'para.location-labels.v2';

/**
 * The script that asks for the opening design's style as the root page is read
 * (src/features/routes/map/early-style.ts): the design the device remembers when the public map
 * offers it, else the default, as basemap.ts's readBasemap picks. The host is read off the page's
 * preconnect, which the build points at the configured basemap host (basemap-preconnect.ts), so
 * the script is the same text, and has the same hash in the content policy, whatever the host.
 * Asked as initialStyle asks, so the request and its answer are the same; read as JSON here,
 * undefined for an answer that is not ok. At the default priority, unlike the map file's early
 * request: the style is 3 kB, and the tiles wait on it.
 *
 * With the style in, and the labels not hidden, the first range of each of the design's
 * OPENING_FONTS is asked for from its `glyphs`, as MapLibre's glyph manager asks, so its own
 * request, made once a tile is unpacked, is answered by the browser's cache; each answer is read to
 * its end, so the cache holds all of it. From OpenFreeMap, which answers no stack, a stack's last
 * font alone, as the map asks there (basemap-glyphs.ts's glyphsAddress), each address once. Not
 * before the page's `load`: by then the app's script and stylesheets are in, and the letters
 * share the link with the tiles rather than with the app's code. Plain ES5, for any browser that
 * reads the page.
 */
export function basemapStyleEarlyScript(): string {
  return (
    `(function(){var l=document.querySelector('link[rel=preconnect]');` +
    `if(!window.fetch||!l)return;var d=${JSON.stringify(PUBLIC_BASEMAP_IDS)},k,h;` +
    `try{k=localStorage.getItem(${JSON.stringify(BASEMAP_STORAGE_KEY)});` +
    `h=localStorage.getItem(${JSON.stringify(MAP_LABELS_STORAGE_KEY)})=='hidden'}catch(e){}` +
    `if(d.indexOf(k)<0)k=d[0];var u=l.href+'styles/'+k;` +
    `var s=fetch(u).then(function(r){return r.ok?r.json():void 0});` +
    `s.catch(function(){});window.${EARLY_STYLE}={url:u,style:s};` +
    `s.then(function(j){if(h||!j||typeof j.glyphs!='string')return;` +
    `var g=function(){var a={};(${JSON.stringify(OPENING_FONTS)})[k].forEach(function(f){` +
    `if(j.glyphs.indexOf(${JSON.stringify(OPENFREEMAP_GLYPHS)})==0)f=f.split(',').pop();` +
    `var x=j.glyphs.replace('{fontstack}',f).replace('{range}','0-255');if(a[x])return;a[x]=1;` +
    `fetch(x)` +
    `.then(function(r){return r.arrayBuffer()}).catch(function(){})})};` +
    `document.readyState=='complete'?g():addEventListener('load',g)}).catch(function(){})})()`
  );
}

/**
 * The opening style asked for by the root index.html as it is read, after its preconnect and
 * ahead of the app's script and stylesheets (a script after a stylesheet waits for it). The
 * studio's and the contributor page's maps make their own.
 */
export function basemapStyleEarly(): Plugin {
  const script = basemapStyleEarlyScript();
  return {
    name: 'para:basemap-style-early',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (ctx.path !== '/index.html') return html;
        return { html, tags: [{ tag: 'script', children: script, injectTo: 'head' }] };
      },
    },
  };
}

/** The lazy dressings' module (src/features/routes/map/lazy-dressings.ts), its chunk's entry. */
const LAZY_DRESSINGS = /[\\/]src[\\/]features[\\/]routes[\\/]map[\\/]lazy-dressings\.ts$/;

/**
 * A modulepreload for the dressings' chunk on each page that opens on a map, so it downloads beside
 * the page's own script rather than once the map asks for its style (dressings-loader.ts): the map
 * waits for it, up to a cap, before it is made. Not on the contributor page, which asks for it with
 * its map, after its first screen (use-map-code.ts). Last in the head, after the stylesheets and
 * Vite's own preloads. The build only: the dev server has no chunks.
 */
export function dressingsPreload(): Plugin {
  return {
    name: 'para:dressings-preload',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (ctx.path === '/contribute/index.html') return html;
        const chunk = Object.values(ctx.bundle ?? {}).find(
          (file) => file.type === 'chunk' && LAZY_DRESSINGS.test(file.facadeModuleId ?? ''),
        );
        if (!chunk) return html;
        return {
          html,
          tags: [
            {
              tag: 'link',
              attrs: { rel: 'modulepreload', crossorigin: true, href: `/${chunk.fileName}` },
              injectTo: 'head',
            },
          ],
        };
      },
    },
  };
}

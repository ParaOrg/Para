import type { Plugin } from 'vite';

import {
  BASEMAP_STORAGE_KEY,
  EARLY_STYLE,
  PUBLIC_BASEMAP_IDS,
} from '../../../src/features/routes/map/early-style.ts';

/**
 * The script that asks for the opening design's style as the root page is read
 * (src/features/routes/map/early-style.ts): the design the device remembers when the public map
 * offers it, else the default, as basemap.ts's readBasemap picks. The host is read off the page's
 * preconnect, which the build points at the configured basemap host (basemap-preconnect.ts), so
 * the script is the same text, and has the same hash in the content policy, whatever the host.
 * Asked as initialStyle asks, so the request and its answer are the same; read as JSON here,
 * undefined for an answer that is not ok. At the default priority, unlike the map file's early
 * request: the style is 3 kB, and the tiles wait on it. Plain ES5, for any browser that reads the
 * page.
 */
export function basemapStyleEarlyScript(): string {
  return (
    `(function(){var l=document.querySelector('link[rel=preconnect]');` +
    `if(!window.fetch||!l)return;var d=${JSON.stringify(PUBLIC_BASEMAP_IDS)},k;` +
    `try{k=localStorage.getItem(${JSON.stringify(BASEMAP_STORAGE_KEY)})}catch(e){}` +
    `if(d.indexOf(k)<0)k=d[0];var u=l.href+'styles/'+k;` +
    `var s=fetch(u).then(function(r){return r.ok?r.json():void 0});` +
    `s.catch(function(){});window.${EARLY_STYLE}={url:u,style:s}})()`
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

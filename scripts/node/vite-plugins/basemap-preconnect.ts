import type { Plugin } from 'vite';

import { parseBasemapHost } from '../../../src/shared/config/basemap-host.ts';
import { withBasemapPreconnect } from '../basemap-offline.ts';

/**
 * Points index.html's preconnect at the basemap host the app reads in this mode
 * (shared/config/env.ts; see withBasemapPreconnect), so `npm run dev` names the host its own map
 * asks, and index.html's early style request (basemap-style-early.ts), which reads the host off
 * this link, asks there too.
 */
export function basemapPreconnect(): Plugin {
  let host = '';
  return {
    name: 'para:basemap-preconnect',
    configResolved(config) {
      host = parseBasemapHost(config.env.VITE_BASEMAP_HOST);
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => withBasemapPreconnect(html, host),
    },
  };
}

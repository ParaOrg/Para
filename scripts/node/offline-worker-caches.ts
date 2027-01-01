import type { VitePWAOptions } from 'vite-plugin-pwa';

import type { BasemapCacheRules } from './basemap-offline.ts';

type RuntimeCaching = NonNullable<NonNullable<VitePWAOptions['workbox']>['runtimeCaching']>;

/**
 * What the public map's offline worker keeps as it is used: the published map's
 * index, its lines and signboards, place search's landmarks, the footbridges, the terminals,
 * the landmarks the map names at city zoom, what's new, and the basemap's files and tiles. Workbox
 * copies each `urlPattern` function into the worker as text, so none of them may
 * reach a value outside itself; the basemap's host travels in its rules' regular
 * expressions instead.
 */
export function runtimeCaches(basemapRules: BasemapCacheRules): RuntimeCaching {
  return [
    {
      // The published map's index: fresh when the network answers in
      // time, the last copy otherwise. Only GET, only this file — the
      // studio's database reads share the origin and must never come
      // from here. (Shapes 1 to 5, /data/map.json, /data/index.json,
      // /data/index.v3.json, /data/index.v4.json and /data/index.v5.json,
      // are older apps', each read through its own worker; an older copy
      // left in this store is the offline map until the new one is
      // fetched, map-file.ts's STORED_OLD. maxEntries 1 drops it only when
      // the new one is stored.)
      urlPattern: ({ url, request }) =>
        request.method === 'GET' &&
        url.origin === self.location.origin &&
        url.pathname === '/data/index.v6.json',
      handler: 'NetworkFirst',
      options: {
        cacheName: 'map-file',
        networkTimeoutSeconds: 3,
        // Only a real 200. Nothing here is fetched opaque (same origin,
        // and MapLibre asks with CORS), and Chrome charges an opaque
        // entry several MB of quota.
        cacheableResponse: { statuses: [200] },
        expiration: { maxEntries: 1 },
        plugins: [
          {
            // Only JSON. The host answers a missing file with the
            // map's page, 200 (wrangler.jsonc, single-page-application),
            // and a 200 alone would keep that page as the map. Inline: the
            // worker is written from this.
            cacheWillUpdate: async ({ response }) =>
              (response.headers.get('content-type') ?? '').startsWith('application/json')
                ? response
                : null,
          },
          {
            // Stamp what comes from the store, so the page can say
            // "Not refreshed" honestly even while the phone believes it
            // is online (a slow network answered after the timeout).
            cachedResponseWillBeUsed: async ({ cachedResponse }) => {
              if (!cachedResponse) return null;
              const headers = new Headers(cachedResponse.headers);
              headers.set('x-para-served-from', 'cache');
              return new Response(cachedResponse.body, {
                status: cachedResponse.status,
                statusText: cachedResponse.statusText,
                headers,
              });
            },
          },
        ],
      },
    },
    {
      // A direction's full line, read when it is lit or opened: fresh
      // when the network answers in time, else the copy kept — every
      // line seen stays, so offline keeps what was ridden. A line is
      // 1 kB or so over the wire; the cap is the whole map, twice.
      urlPattern: ({ url, request }) =>
        request.method === 'GET' &&
        url.origin === self.location.origin &&
        url.pathname.startsWith('/data/lines/'),
      handler: 'NetworkFirst',
      options: {
        cacheName: 'map-lines',
        networkTimeoutSeconds: 3,
        cacheableResponse: { statuses: [200] },
        expiration: { maxEntries: 4000, purgeOnQuotaError: true },
        plugins: [
          {
            // Only JSON: a line not there is the map's page, 200 (above).
            // A page an older worker kept is passed over, not served.
            cacheWillUpdate: async ({ response }) =>
              (response.headers.get('content-type') ?? '').startsWith('application/json')
                ? response
                : null,
            cachedResponseWillBeUsed: async ({ cachedResponse }) =>
              cachedResponse &&
              (cachedResponse.headers.get('content-type') ?? '').startsWith('application/json')
                ? cachedResponse
                : null,
            // Refused for now (429, workers/tiles/src/rate-limit.ts) is an answer, so NetworkFirst
            // passes it on: the copy kept is better. With none the page gets the 429, and waits.
            handlerWillRespond: async ({ request, response }) => {
              if (response.status !== 429) return response;
              const copy = await (await caches.open('map-lines')).match(request);
              const type = copy?.headers.get('content-type') ?? '';
              return copy && type.startsWith('application/json') ? copy : response;
            },
          },
        ],
      },
    },
    {
      // A direction's signboards (0010): from the cache once seen, as a
      // board's name is a new uuid whenever it changes — so a board
      // ridden with stays offline. A few kB each.
      urlPattern: ({ url, request }) =>
        request.method === 'GET' &&
        url.origin === self.location.origin &&
        url.pathname.startsWith('/data/signboards/'),
      handler: 'CacheFirst',
      options: {
        cacheName: 'signboards',
        cacheableResponse: { statuses: [200] },
        expiration: { maxEntries: 2000, purgeOnQuotaError: true },
        plugins: [
          {
            // Only an SVG: a board not there is the map's page, 200,
            // and cache-first would have kept it under that name for
            // good. A page an older worker kept so is passed over, and
            // the board asked of the network again.
            cacheWillUpdate: async ({ response }) =>
              (response.headers.get('content-type') ?? '').startsWith('image/svg+xml')
                ? response
                : null,
            cachedResponseWillBeUsed: async ({ cachedResponse }) =>
              cachedResponse &&
              (cachedResponse.headers.get('content-type') ?? '').startsWith('image/svg+xml')
                ? cachedResponse
                : null,
          },
        ],
      },
    },
    {
      // Place search's OpenStreetMap landmarks (.scratch/place-search,
      // decision 7): read on the first search, then served from the copy
      // kept at once and refreshed behind it. The file changes monthly and
      // is some 180 kB over the wire, so waiting on the network for it
      // would only slow a search; offline, the copy is the search.
      urlPattern: ({ url, request }) =>
        request.method === 'GET' &&
        url.origin === self.location.origin &&
        url.pathname === '/data/landmarks.v1.json',
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'landmarks',
        cacheableResponse: { statuses: [200] },
        expiration: { maxEntries: 1, purgeOnQuotaError: true },
        plugins: [
          {
            // Only JSON: a file not there is the map's page, 200.
            cacheWillUpdate: async ({ response }) =>
              (response.headers.get('content-type') ?? '').startsWith('application/json')
                ? response
                : null,
          },
        ],
      },
    },
    {
      // The establishment files and Overture's (.scratch/establishments, steps E3a to E3c):
      // the index and the cells the map has looked at, read once the map
      // reaches street level with Location Labels on, then served from the
      // copy kept at once and refreshed behind it, as the landmarks are. A
      // cell is some 10 kB over the wire; the index names each cell's hash,
      // so a changed cell is read again. Offline before the first read, the
      // map simply draws none.
      urlPattern: ({ url, request }) =>
        request.method === 'GET' &&
        url.origin === self.location.origin &&
        (url.pathname.startsWith('/data/establishments/v1/') ||
          url.pathname.startsWith('/data/overture/v1/')) &&
        url.pathname.endsWith('.json'),
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'establishments',
        cacheableResponse: { statuses: [200] },
        // Two folders' indexes and the cells looked at in each.
        expiration: { maxEntries: 120, purgeOnQuotaError: true },
        plugins: [
          {
            // Only JSON: a file not there is the map's page, 200.
            cacheWillUpdate: async ({ response }) =>
              (response.headers.get('content-type') ?? '').startsWith('application/json')
                ? response
                : null,
          },
        ],
      },
    },
    {
      // The map's OpenStreetMap footbridges (.scratch/footbridges): read the
      // first time the map reaches street level, then served from the copy
      // kept at once and refreshed behind it, as the landmarks are. The file
      // changes monthly and is some 20 kB over the wire; offline before the
      // first read, the map simply draws none.
      urlPattern: ({ url, request }) =>
        request.method === 'GET' &&
        url.origin === self.location.origin &&
        url.pathname === '/data/footbridges.v1.json',
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'footbridges',
        cacheableResponse: { statuses: [200] },
        expiration: { maxEntries: 1, purgeOnQuotaError: true },
        plugins: [
          {
            // Only JSON: a file not there is the map's page, 200.
            cacheWillUpdate: async ({ response }) =>
              (response.headers.get('content-type') ?? '').startsWith('application/json')
                ? response
                : null,
          },
        ],
      },
    },
    {
      // OpenStreetMap's terminals (.scratch/terminals): read when the map
      // first draws its places, then served from the copy kept at once and
      // refreshed behind it, as the footbridges are. Some 40 kB, changed
      // monthly; offline before the first read, the map simply draws none.
      urlPattern: ({ url, request }) =>
        request.method === 'GET' &&
        url.origin === self.location.origin &&
        url.pathname === '/data/terminals.v1.json',
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'terminals',
        cacheableResponse: { statuses: [200] },
        expiration: { maxEntries: 1, purgeOnQuotaError: true },
        plugins: [
          {
            // Only JSON: a file not there is the map's page, 200.
            cacheWillUpdate: async ({ response }) =>
              (response.headers.get('content-type') ?? '').startsWith('application/json')
                ? response
                : null,
          },
        ],
      },
    },
    {
      // The landmarks the map names at city zoom (scripts/map-landmarks/):
      // read as the map first draws its places, which is as it opens, then
      // served from the copy kept at once and refreshed behind it, as the
      // terminals are. Some 22 kB, changed monthly; offline before the first
      // read, the map simply names none. Not precached: the first visit online
      // reads it anyway.
      urlPattern: ({ url, request }) =>
        request.method === 'GET' &&
        url.origin === self.location.origin &&
        url.pathname === '/data/map-landmarks.v1.json',
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'map-landmarks',
        cacheableResponse: { statuses: [200] },
        expiration: { maxEntries: 1, purgeOnQuotaError: true },
        plugins: [
          {
            // Only JSON: a file not there is the map's page, 200.
            cacheWillUpdate: async ({ response }) =>
              (response.headers.get('content-type') ?? '').startsWith('application/json')
                ? response
                : null,
          },
        ],
      },
    },
    {
      // What's new (public/whats-new.json): fresh when the network answers in time, so a waiting
      // version's notes are the ones served; the last copy otherwise, so the changelog page lists
      // the versions offline. Not precached: its name has no hash, and the page reads it fresh.
      // A few kB; one copy.
      urlPattern: ({ url, request }) =>
        request.method === 'GET' &&
        url.origin === self.location.origin &&
        url.pathname === '/whats-new.json',
      handler: 'NetworkFirst',
      options: {
        cacheName: 'whats-new',
        networkTimeoutSeconds: 3,
        cacheableResponse: { statuses: [200] },
        expiration: { maxEntries: 1, purgeOnQuotaError: true },
        plugins: [
          {
            // Only JSON: a file not there is the map's page, 200.
            cacheWillUpdate: async ({ response }) =>
              (response.headers.get('content-type') ?? '').startsWith('application/json')
                ? response
                : null,
          },
        ],
      },
    },
    {
      // Style, TileJSON, sprites, glyphs: served from the cache at once,
      // refreshed behind it. Glyphs are one entry per font stack and range:
      // three Noto Sans faces and the names' three Livvic pairs, so it is roomy.
      urlPattern: basemapRules.meta,
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'basemap-meta',
        cacheableResponse: { statuses: [200] },
        expiration: {
          maxEntries: 500,
          maxAgeSeconds: 30 * 24 * 60 * 60,
          purgeOnQuotaError: true,
        },
      },
    },
    {
      // Tiles: places already viewed work offline. The vector source
      // stops at zoom 14, where a central-Manila tile is ~450 kB stored,
      // and Metro Manila is about 110 such tiles: a normal commuter keeps
      // 30–100 MB, and 1,000 entries is a ceiling only a cross-country
      // pan reaches. When the quota is hit, this cache is the first to go.
      urlPattern: basemapRules.tiles,
      handler: 'CacheFirst',
      options: {
        cacheName: 'basemap-tiles',
        cacheableResponse: { statuses: [200] },
        expiration: {
          maxEntries: 1000,
          maxAgeSeconds: 30 * 24 * 60 * 60,
          purgeOnQuotaError: true,
        },
      },
    },
    // Everything else — non-GET, Supabase, OSRM — never meets a cache.
  ];
}

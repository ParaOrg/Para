// The retiring worker the production site served as /sw.js while it showed Coming soon
// (workers/site/src/retiring-worker.ts before the public launch), kept byte for byte below this
// header. Phones that ran it are what retire-pwa-test brings back to the map's real worker.

// Para's map is not on show yet: this worker removes the installed copy.
const MAP_CACHES = ["map-file","map-lines","signboards","landmarks","establishments","footbridges","terminals","map-landmarks","basemap-meta","basemap-tiles"];
const MAP_CACHE_PREFIXES = ["workbox-","para-ph-"];
const KEPT_PATHS = ["/studio","/contribute"];

const isMapCache = (name) =>
  MAP_CACHES.includes(name) || MAP_CACHE_PREFIXES.some((prefix) => name.startsWith(prefix));

const isKept = (url) => {
  const { pathname } = new URL(url);
  return KEPT_PATHS.some((path) => pathname === path || pathname.startsWith(path + '/'));
};

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const names = await caches.keys();
      await Promise.all(names.filter(isMapCache).map((name) => caches.delete(name)));
      await self.registration.unregister();
      const windows = await self.clients.matchAll({ type: 'window' });
      await Promise.all(
        windows.filter((client) => !isKept(client.url)).map((client) => client.navigate(client.url)),
      );
    })(),
  );
});

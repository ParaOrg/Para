import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

import { STYLE_URL } from '@/features/routes/map/map-view';
import { takeTilesAsked, takeTilesAskedLater } from '@/features/routes/map/tiles-asked';
import { MAP_FILE_URL } from '@/features/routes/published/map-file';
import { noop } from '@/shared/utils/noop';

import { afterFirstScreen } from './after-first-screen';
import { isOldAppInControl } from './old-app';
import { styleFiles } from './style-files';

/**
 * The service worker, registered from the public page only. The studio never runs this, and the
 * plugin injects no registration script of its own (scripts/node/offline-worker.ts,
 * `injectRegister: false`), so /studio/ stays a plain page.
 *
 * A new version is never applied on its own: it waits, `needRefresh` turns true, and the page
 * shows the update card. The one exception is a phone still carrying the old app's worker
 * (old-app.ts): ours takes over from it as on a first visit, with no prompt and no reload. Under
 * `npm run dev` the virtual module is a no-op, so the headless checks never meet a worker.
 */

let needRefresh = false;
let applyUpdate: (() => Promise<void>) | null = null;
let registration: ServiceWorkerRegistration | undefined;
const listeners = new Set<() => void>();

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  // A page nobody controls yet is a first visit: see warmCaches. Read before registering, so a
  // worker that claims the page meanwhile cannot hide it. Its install waits for the map's opening.
  const firstVisit = !navigator.serviceWorker.controller;
  afterFirstScreen(firstVisit, () => {
    void isOldAppInControl().then((replacesOldApp) => register(firstVisit, replacesOldApp));
  });
}

function register(firstVisit: boolean, replacesOldApp: boolean): void {
  let isHandingOver = replacesOldApp;
  applyUpdate = registerSW({
    onNeedRefresh() {
      if (isHandingOver) {
        isHandingOver = false;
        void takeOverFromOldApp();
        return;
      }
      needRefresh = true;
      for (const l of listeners) l();
    },
    // The plugin reloads the page when a worker takes over from another. Only a
    // commuter who was offered the update (here or in another tab) has asked
    // for that: the hand-over from the old app must not reload mid-ride.
    onNeedReload() {
      if (needRefresh) window.location.reload();
    },
    onRegisteredSW(_url, r) {
      registration = r;
      // The browser re-checks the worker on a navigation, but an installed app
      // can stay open for days; ask once an hour as well.
      // With no network the check fails; the next hour, or the next visit, asks again.
      if (r) window.setInterval(() => r.update().catch(noop), 60 * 60 * 1000);
      if (firstVisit) void warmCaches();
    },
  });
}

/**
 * Our worker is installed and waiting behind the old app's. Tell it to take
 * over now, as it would have on a first visit, then fill its caches the way
 * a first visit does: the page's requests so far went through the old worker.
 */
async function takeOverFromOldApp(): Promise<void> {
  const tookOver = new Promise<void>((resolve) =>
    navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }),
  );
  void applyUpdate?.();
  await tookOver;
  await warmCaches();
}

/**
 * On the first visit the page fetches the map file and the basemap's style before the new worker
 * has taken control, so none of it reaches the worker's caches — and an install followed by
 * airplane mode would open to a map with no routes. Once the worker controls the page, ask for
 * those few small files again: a conditional request each, answered 304, and this time the worker
 * stores them. So too the basemap tiles the map asked for until then, which the browser's own
 * cache answers, and any of its first screen still to come, once they have (tiles-asked.ts).
 * Glyphs, and tiles further afield, are left to normal use. From the second visit on the page's
 * own requests go through the worker, so this is not run again.
 */
async function warmCaches(): Promise<void> {
  if (!navigator.serviceWorker.controller) {
    await new Promise<void>((resolve) =>
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }),
    );
  }
  const quiet = (url: string) => fetch(url).catch(() => undefined);
  takeTilesAskedLater((tiles) => void Promise.all(tiles.map(quiet)));
  const [, style] = await Promise.all([
    quiet(MAP_FILE_URL),
    quiet(STYLE_URL),
    ...takeTilesAsked().map(quiet),
  ]);
  const json: unknown = await style?.json().catch(() => null);
  const scale = window.devicePixelRatio > 1 ? '@2x' : '';
  await Promise.all(styleFiles(json, scale).map(quiet));
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** True once a newer version is waiting. */
export function useNeedRefresh(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => needRefresh,
    () => false,
  );
}

/**
 * Tells the waiting worker to take over, and reloads once it has. The reload
 * is our own: the plugin's helper only reloads when the page was already
 * controlled when it registered, which a first visit is not.
 */
export function reloadToUpdate(): void {
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
    once: true,
  });
  void applyUpdate?.();
}

/**
 * Reload into the newest app there is, for a map file this one is too old to
 * read. A plain reload cannot: with `registerType: 'prompt'` the old worker
 * keeps control and serves the same old shell from its precache, and the
 * banner would come straight back. A worker already waiting is
 * swapped in; otherwise the worker is asked to check, given a few seconds to
 * install what it finds, and swapped in if it did. Reload either way.
 */
export async function reloadForNewerApp(): Promise<void> {
  if (needRefresh) return reloadToUpdate();
  if (registration) {
    await registration.update().catch(() => undefined);
    if (registration.installing || registration.waiting) {
      await new Promise<void>((resolve) => {
        const stop = subscribe(() => {
          stop();
          resolve();
        });
        window.setTimeout(resolve, 10_000);
      });
      if (needRefresh) return reloadToUpdate();
    }
  }
  window.location.reload();
}

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

/**
 * The OSM routes page, a chunk of its own: the studio's first load carries none of it, and the
 * public page never asks for it (scripts/checks/check-build.mjs).
 */
const loadOsmRoutesPage = retryingImport(() => import('./osm-routes-page'));

export const OsmRoutesPage = retryingLazy(() =>
  loadOsmRoutesPage().then((module) => module.OsmRoutesPage),
);

/**
 * Fetches the page's chunk ahead, once the studio is idle, so choosing OSM routes on the switch
 * shows the page at once, as choosing a map does.
 */
export function preloadOsmRoutesPage(): void {
  loadOsmRoutesPage().catch((error: unknown) => {
    console.warn(
      'The OSM routes page could not be fetched ahead; it is asked again when opened.',
      error,
    );
  });
}

import { retryingLazy } from '@/shared/lib/retrying-lazy';
import { retryingImport } from '@/shared/utils/retrying-import';

/**
 * The OSM routes page, a chunk of its own: the studio fetches it only when the address asks for
 * the page, and the public page never does (scripts/checks/check-build.mjs).
 */
const loadOsmRoutesPage = retryingImport(() => import('./osm-routes-page'));

export const OsmRoutesPage = retryingLazy(() =>
  loadOsmRoutesPage().then((module) => module.OsmRoutesPage),
);

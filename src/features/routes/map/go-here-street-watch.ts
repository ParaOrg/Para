import type { MapLibreMap } from 'maplibre-gl';

import { retryingImport } from '@/shared/utils/retrying-import';

import type { GoHereWalk, GoHereWalkEnds } from './go-here-walk-layers';
import type { streetWalkAround } from './street-walk-around';
import type { WalkEnds } from './use-street-walk';
import type { StreetWalk } from '../geo/street-walk';

// The street walk's search, a chunk of its own: fetched as a walk is first in sight at street level.
const loadStreetWalk = retryingImport(() => import('./street-walk-around'));

/** The basemap's source, whose streets a walk is found along (walk-ways-around.ts). */
const BASEMAP = 'openmaptiles';
/**
 * The zoom from which the map loads tiles with every street: walk-ways-around.ts's STREET_ZOOM,
 * written here as importing it would bring that file out of the search's chunk.
 */
export const LOOK_ZOOM = 14;

/** The camera still and the basemap's tiles in sight all in. */
const isSettled = (map: MapLibreMap): boolean =>
  !map.isMoving() && !!map.getSource(BASEMAP) && map.isSourceLoaded(BASEMAP);

/** Both ends in sight at street level, so the streets round them and between are loaded. */
const isInSight = (map: MapLibreMap, { start, end }: WalkEnds): boolean => {
  if (map.getZoom() < LOOK_ZOOM) return false;
  const bounds = map.getBounds();
  return bounds.contains(start) && bounds.contains(end);
};

/**
 * Looks for each of a Go here trip's walks along the streets, and tells `onFound` of one that is.
 * The map holds the streets only where it is looked at closely, so a walk is looked for each time
 * the camera stops with both its ends in sight, until the streets have answered; the answer stands
 * for as long as the trip is open, so the line never goes back and forth. Looked for once the
 * camera is still, never during a pan, and at a frame drawn rather than at MapLibre's `idle`,
 * which never comes while the trip's arrows flow. Gives what stops it.
 */
export function watchForStreets(
  map: MapLibreMap,
  { start, boardAt, getOffAt, place }: GoHereWalkEnds,
  onFound: (walk: GoHereWalk, found: StreetWalk) => void,
  load: () => Promise<{ streetWalkAround: typeof streetWalkAround }> = loadStreetWalk,
): () => void {
  const unanswered = new Map<GoHereWalk, WalkEnds>([
    ['to-board', { start, end: boardAt }],
    ['from-stop', { start: getOffAt, end: place }],
  ]);
  const inSight = () => [...unanswered].filter(([, ends]) => isInSight(map, ends));
  let isDue = true;
  const handleMoveEnd = () => {
    isDue = true;
    // A map at rest draws no frame till asked.
    map.triggerRepaint();
  };
  const handleRender = () => {
    if (!isDue || !isSettled(map)) return;
    isDue = false;
    if (inSight().length === 0) return;
    load()
      .then(({ streetWalkAround: search }) => {
        // Moved on while the search was fetched: looked for at its next stop.
        if (!isSettled(map)) {
          isDue = true;
          return;
        }
        for (const [walk, ends] of inSight()) {
          const found = search(map, ends.start, ends.end);
          // The tiles round both ends are not in, or could not be: no answer yet.
          if (found.straightBecause === 'no-streets') continue;
          unanswered.delete(walk);
          if (found.straightBecause === null) onFound(walk, found);
        }
        if (unanswered.size === 0) stop();
      })
      .catch((error: unknown) => {
        console.warn('A walk could not be looked for along the streets; it stays straight.', error);
      });
  };
  const stop = () => {
    unanswered.clear();
    map.off('moveend', handleMoveEnd);
    map.off('render', handleRender);
  };
  map.on('moveend', handleMoveEnd);
  map.on('render', handleRender);
  map.triggerRepaint();
  return stop;
}

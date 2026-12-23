import type { MapLibreMap, MapSourceDataEvent } from 'maplibre-gl';

import { haversine, type LngLat } from '@/shared/utils/geo';
import { retryingImport } from '@/shared/utils/retrying-import';

import type { GoHereWalk, GoHereWalkEnds } from './go-here-walk-layers';
import type { streetAnswerAround } from './street-walk-around';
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
/**
 * A walk shorter than this stays straight: over so few metres, going out to the middle of the
 * street and back is most of the way found, and makes a few steps look like a walk.
 */
const MIN_WALK_M = 30;
/** How much shorter a way must be to take the place of one shown: what the trip's words can tell. */
const WORTH_CHANGING_M = 10;

/** A walk still looked for. */
interface Sought extends WalkEnds {
  walk: GoHereWalk;
  /** The tiles it was looked for in: not searched again until others are in. */
  seen: Set<string>;
  /** The length of the way shown; null while it is straight. */
  shownM: number | null;
}

/** The camera still and the basemap's tiles in sight all in, or failed. */
const isSettled = (map: MapLibreMap): boolean =>
  !map.isMoving() && !!map.getSource(BASEMAP) && map.isSourceLoaded(BASEMAP);

/** Both ends in sight at street level, so the streets round them are asked for. */
const isInSight = (map: MapLibreMap, { start, end }: WalkEnds): boolean => {
  if (map.getZoom() < LOOK_ZOOM) return false;
  const bounds = map.getBounds();
  return bounds.contains(start) && bounds.contains(end);
};

/**
 * Looks for each of a Go here trip's walks along the streets, and tells `onFound` of one that is.
 * The map holds the streets only where it is looked at closely, so a walk is looked for as the
 * camera stops with both its ends in sight, and again as more tiles round it come in, until all of
 * them are. A way found in part of them is shown at once, and gives way once at most, to a shorter
 * one; it never goes back to the straight line. Looked for once the camera is still, never during
 * a pan, and at a frame drawn rather than at MapLibre's `idle`, which never comes while the trip's
 * arrows flow. Gives what stops it.
 */
export function watchForStreets(
  map: MapLibreMap,
  { start, boardAt, getOffAt, place }: GoHereWalkEnds,
  onFound: (walk: GoHereWalk, found: StreetWalk) => void,
  load: () => Promise<{ streetAnswerAround: typeof streetAnswerAround }> = loadStreetWalk,
): () => void {
  const seek = (walk: GoHereWalk, from: LngLat, to: LngLat): Sought => ({
    walk,
    start: from,
    end: to,
    seen: new Set(),
    shownM: null,
  });
  let left = [seek('to-board', start, boardAt), seek('from-stop', getOffAt, place)].filter(
    (walk) => haversine(walk.start, walk.end) >= MIN_WALK_M,
  );
  const inSight = () => left.filter((walk) => isInSight(map, walk));
  let isDue = true;
  const handleMoveEnd = () => {
    isDue = true;
    // A map at rest draws no frame till asked.
    map.triggerRepaint();
  };
  // A tile can come in after the map says all are, once another has failed.
  const handleSourceData = ({ sourceId, tile }: MapSourceDataEvent) => {
    if (sourceId === BASEMAP && tile) handleMoveEnd();
  };
  const handleRender = () => {
    if (!isDue || !isSettled(map)) return;
    isDue = false;
    if (inSight().length === 0) return;
    load()
      .then(({ streetAnswerAround: search }) => {
        // Moved on while the search was fetched: looked for at its next stop.
        if (!isSettled(map)) {
          isDue = true;
          return;
        }
        for (const walk of inSight()) look(walk, search);
        if (left.length === 0) stop();
      })
      .catch((error: unknown) => {
        console.warn('A walk could not be looked for along the streets; it stays straight.', error);
      });
  };
  const look = (sought: Sought, search: typeof streetAnswerAround) => {
    const answer = search(map, sought.start, sought.end, sought.seen);
    if (!answer) return;
    sought.seen.add(answer.tilesName);
    const { metres, straightBecause } = answer.walk;
    const isChange = sought.shownM !== null;
    const isBetter = sought.shownM === null || metres <= sought.shownM - WORTH_CHANGING_M;
    const isShown = straightBecause === null && isBetter;
    if (answer.isWhole || (isShown && isChange)) left = left.filter((other) => other !== sought);
    if (!isShown) return;
    sought.shownM = metres;
    onFound(sought.walk, answer.walk);
  };
  const stop = () => {
    left = [];
    map.off('moveend', handleMoveEnd);
    map.off('sourcedata', handleSourceData);
    map.off('render', handleRender);
  };
  map.on('moveend', handleMoveEnd);
  map.on('sourcedata', handleSourceData);
  map.on('render', handleRender);
  map.triggerRepaint();
  return stop;
}

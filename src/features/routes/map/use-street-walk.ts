import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo, useState } from 'react';

import { haversine, type LngLat } from '@/shared/utils/geo';
import { retryingImport } from '@/shared/utils/retrying-import';

import type { StraightReason, StreetWalk } from '../geo/street-walk';

// The street walk's search: not in the code the page opens with (street-walk-around.ts).
const loadStreetWalk = retryingImport(() => import('./street-walk-around'));

/** Where a walk starts and ends. */
export interface WalkEnds {
  start: LngLat;
  end: LngLat;
}

/** The walk drawn: its line, its length for its time, and whether it is the lighter straight line. */
export interface DrawnWalk {
  line: LngLat[];
  metres: number;
  /** No walk along the streets was found: the straight line, drawn lighter. */
  isStraight: boolean;
  /** Why it is straight (streetWalk); null along the streets, or before the streets are looked at. */
  straightBecause: StraightReason | null;
  /** The streets have been looked at: this is the walk kept, along them or, with none, straight. */
  hasLooked: boolean;
}

interface Found {
  ends: WalkEnds;
  walk: StreetWalk;
}

/** The basemap's source, whose streets the walk is found along (walk-ways-around.ts). */
const BASEMAP = 'openmaptiles';

/** The camera still and the basemap's tiles in sight all in, so the streets round both ends are there. */
function isSettled(map: MapLibreMap): boolean {
  return !map.isMoving() && (!map.getSource(BASEMAP) || map.isSourceLoaded(BASEMAP));
}

/**
 * The walk between `ends` along the streets: the straight line at first, then, once the camera has
 * stopped and the tiles round both ends are in, the walk along them, worked out once for those
 * ends (kept as one object while they stay put, useFromYou). Null with no ends. Looked for at each
 * frame drawn, not at MapLibre's `idle`: a trip's flowing arrows draw a frame each tick, so the
 * map is never idle while one is open.
 */
export function useStreetWalk(map: MapLibreMap | null, ends: WalkEnds | null): DrawnWalk | null {
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    if (!map || !ends) return;
    let isGone = false;
    let markSettled: (() => void) | null = null;
    const settled = new Promise<void>((resolve) => {
      markSettled = resolve;
    });
    const handleRender = () => {
      if (!isSettled(map)) return;
      map.off('render', handleRender);
      markSettled?.();
    };
    map.on('render', handleRender);
    // A map at rest draws no frame till asked.
    map.triggerRepaint();
    const { start, end } = ends;
    // Fetched while the camera moves, run once it has settled.
    Promise.all([loadStreetWalk(), settled])
      .then(([{ streetWalkAround }]) => {
        if (!isGone) setFound({ ends, walk: streetWalkAround(map, start, end) });
      })
      .catch((error: unknown) => {
        console.warn('The walk along the streets could not be loaded; it stays straight.', error);
        if (!isGone) setFound({ ends, walk: straightWalk(ends) });
      });
    return () => {
      isGone = true;
      map.off('render', handleRender);
    };
  }, [map, ends]);
  // One object while the walk stays the same, so the map is given it once (WalkToBoard).
  return useMemo(() => drawn(ends, found), [ends, found]);
}

function drawn(ends: WalkEnds | null, found: Found | null): DrawnWalk | null {
  if (!ends) return null;
  if (found?.ends === ends) {
    const { coordinates, metres, straightBecause } = found.walk;
    const isStraight = straightBecause !== null;
    return { line: coordinates, metres, isStraight, straightBecause, hasLooked: true };
  }
  // Drawn plain until the streets have been looked at: lighter only once none are found.
  const { coordinates, metres } = straightWalk(ends);
  return { line: coordinates, metres, isStraight: false, straightBecause: null, hasLooked: false };
}

/** The straight line between `ends`, as streetWalk gives it when the streets give none. */
function straightWalk({ start, end }: WalkEnds): StreetWalk {
  return {
    coordinates: [start, end],
    metres: haversine(start, end),
    straightBecause: 'no-streets',
  };
}

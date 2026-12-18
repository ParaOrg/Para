import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo, useState } from 'react';

import { haversine, type LngLat } from '@/shared/utils/geo';
import { retryingImport } from '@/shared/utils/retrying-import';

import type { StreetWalk } from '../geo/street-walk';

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
}

interface Found {
  ends: WalkEnds;
  walk: StreetWalk;
}

/**
 * The walk between `ends` along the streets: the straight line at first, then, once the map has
 * settled after its move and loaded the streets round both ends, the walk along them, worked out
 * once for those ends (kept as one object while they stay put, useFromYou). Null with no ends.
 */
export function useStreetWalk(map: MapLibreMap | null, ends: WalkEnds | null): DrawnWalk | null {
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    if (!map || !ends) return;
    let isGone = false;
    const { start, end } = ends;
    const handleIdle = () => {
      loadStreetWalk()
        .then(({ streetWalkAround }) => {
          if (!isGone) setFound({ ends, walk: streetWalkAround(map, start, end) });
        })
        .catch((error: unknown) => {
          console.warn('The walk along the streets could not be loaded; it stays straight.', error);
        });
    };
    map.once('idle', handleIdle);
    // A map already at rest renders no frame, so would never be idle again without one.
    map.triggerRepaint();
    return () => {
      isGone = true;
      map.off('idle', handleIdle);
    };
  }, [map, ends]);
  // One object while the walk stays the same, so the map is given it once (WalkToBoard).
  return useMemo(() => drawn(ends, found), [ends, found]);
}

function drawn(ends: WalkEnds | null, found: Found | null): DrawnWalk | null {
  if (!ends) return null;
  if (found?.ends === ends) {
    const { coordinates, metres, straightBecause } = found.walk;
    return { line: coordinates, metres, isStraight: straightBecause !== null };
  }
  return {
    line: [ends.start, ends.end],
    metres: haversine(ends.start, ends.end),
    isStraight: false,
  };
}

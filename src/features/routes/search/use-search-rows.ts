import { useDeferredValue, useMemo } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { MAX_RESULTS, type SearchRow } from './search-rows';
import type { SpotSource } from './spot-source';
import type { LandmarksState } from './use-landmarks';
import type { Hotspot } from '../model/hotspots';
import { combineResults, searchLandmarks } from '../model/landmark-search';
import {
  placeVehicles,
  searchPlaces,
  searchablePlaces,
  type SearchPlace,
} from '../model/place-search';
import type { Direction } from '../model/routes';

/** The rows, and whether more may still come: so the query is not called empty meanwhile. */
export interface SearchRows {
  rows: SearchRow[];
  /** The landmarks or the caller's spots still loading, or the spots' answer still coming. */
  isStillLooking: boolean;
}

/**
 * Place search's rows for what is typed: Para's places first, then the landmarks that are not one
 * of them, MAX_RESULTS in all (decision 9), then the caller's spots, MAX_RESULTS more of their own
 * (the studio's stores): the list scrolls. The matching is memoised: over the landmarks it costs
 * up to about 20 ms on a laptop and more on a phone (tests/unit/landmark-search-test.mjs), and the
 * public map renders far more often than the query changes. It is worked out for the query a
 * moment behind the typing (useDeferredValue): a key shows in the field at once, and the rows
 * follow when the phone has time, a later key taking the place of a match not yet finished.
 */
export function useSearchRows(
  query: string,
  hotspots: readonly Hotspot[],
  landmarks: LandmarksState,
  from: LngLat | null,
  directionsAt: (hotspotId: string) => readonly Direction[],
  noteOf: (place: SearchPlace) => string | null,
  spots?: SpotSource,
): SearchRows {
  const places = useMemo(() => searchablePlaces(hotspots), [hotspots]);
  const landmarkList = landmarks.status === 'ready' ? landmarks.landmarks.landmarks : null;
  const matchedQuery = useDeferredValue(query);
  const matched = useMemo(() => {
    if (matchedQuery.trim() === '') return null;
    return combineResults(
      searchPlaces(matchedQuery, places, from),
      landmarkList ? searchLandmarks(matchedQuery, landmarkList, from) : [],
      places,
      MAX_RESULTS,
    );
  }, [matchedQuery, places, landmarkList, from]);
  // The source's own search, a new function once its spots are read: the memo keys on it.
  const searchSpots = spots?.search;
  const spotMatches = useMemo(
    () =>
      searchSpots && matchedQuery.trim() !== ''
        ? (searchSpots(matchedQuery, from)?.slice(0, MAX_RESULTS) ?? null)
        : [],
    [searchSpots, matchedQuery, from],
  );
  const isStillLooking =
    spotMatches === null || [landmarks.status, spots?.status].includes('loading');
  if (!matched) return { rows: [], isStillLooking };
  const rows: SearchRow[] = [
    ...matched.places.map((match) => ({
      type: 'place' as const,
      match,
      vehicles: placeVehicles(match.place, directionsAt),
      note: noteOf(match.place),
    })),
    ...matched.landmarks.map((match) => ({ type: 'landmark' as const, match })),
    ...(spotMatches ?? []).map((match) => ({ type: 'spot' as const, match })),
  ];
  return { rows, isStillLooking };
}

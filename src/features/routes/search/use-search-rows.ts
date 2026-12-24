import { useDeferredValue, useMemo } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import {
  MAX_AREA_RESULTS,
  MAX_RESULTS,
  landmarksBesideAreas,
  searchRowsOf,
  type SearchRow,
} from './search-rows';
import type { SpotSource } from './spot-source';
import type { AreaSource } from './use-areas';
import type { LandmarksState } from './use-landmarks';
import type { Hotspot } from '../model/hotspots';
import { combineResults, searchLandmarks } from '../model/landmark-search';
import { paraPlaceNames } from '../model/para-place-names';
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
  /** The landmarks, the areas or the caller's spots still loading, or the spots' answer coming. */
  isStillLooking: boolean;
}

/** How many rows each part lists. */
export interface SearchLimits {
  /** Places and landmarks together; and the spots, on their own. */
  results: number;
  areas: number;
}

const LIMITS: SearchLimits = { results: MAX_RESULTS, areas: MAX_AREA_RESULTS };

/** More results from the caller (areas; streets and stores), and longer lists (the studio's groups). */
export interface MoreSources {
  areas?: Omit<AreaSource, 'onPick'>;
  spots?: Omit<SpotSource, 'onPick'>;
  limits?: SearchLimits;
}

/**
 * Place search's rows for what is typed: Para's places first, then the caller's areas, then the
 * landmarks that are not one of them, MAX_RESULTS places and landmarks in all (decision 9), then
 * the caller's spots, MAX_RESULTS more of their own (the studio's stores): the list scrolls. The
 * studio asks for more of each (`limits`), as it lists them in groups. With
 * the areas read, a landmark that is one of them is left out: its area row lists it. The matching is
 * memoised: over the landmarks it costs up to about 20 ms on a laptop and more on a phone
 * (tests/unit/landmark-search-test.mjs), and the public map renders far more often than the query
 * changes. It is worked out for the query a moment behind the typing (useDeferredValue): a key
 * shows in the field at once, and the rows follow when the phone has time, a later key taking the
 * place of a match not yet finished. Where it was typed from (`from`) is held back with the query:
 * a new `from` in the key's own render would match the last query again before the key could show.
 */
export function useSearchRows(
  query: string,
  hotspots: readonly Hotspot[],
  landmarks: LandmarksState,
  from: LngLat | null,
  directionsAt: (hotspotId: string) => readonly Direction[],
  noteOf: (place: SearchPlace) => string | null,
  { areas, spots, limits = LIMITS }: MoreSources = {},
): SearchRows {
  const places = useMemo(() => searchablePlaces(hotspots), [hotspots]);
  const placeNames = useMemo(() => paraPlaceNames(places), [places]);
  // The same set while the index stands (useAreas), so the memo below holds.
  const areaIds = areas?.status === 'ready' ? areas.ids : null;
  const landmarkList = useMemo(() => {
    if (landmarks.status !== 'ready') return null;
    const all = landmarks.landmarks.landmarks;
    return areaIds ? landmarksBesideAreas(all, areaIds) : all;
  }, [landmarks, areaIds]);
  const matchedQuery = useDeferredValue(query);
  const matchedFrom = useDeferredValue(from);
  const matched = useMemo(() => {
    if (matchedQuery.trim() === '') return null;
    return combineResults(
      searchPlaces(matchedQuery, places, matchedFrom),
      landmarkList ? searchLandmarks(matchedQuery, landmarkList, matchedFrom) : [],
      placeNames,
      limits.results,
    );
  }, [matchedQuery, places, placeNames, landmarkList, matchedFrom, limits.results]);
  // The sources' own searches, each a new function once read: the memos key on them.
  const searchAreas = areas?.search;
  const areaMatches = useMemo(
    () =>
      searchAreas && matchedQuery.trim() !== ''
        ? searchAreas(matchedQuery, matchedFrom).slice(0, limits.areas)
        : [],
    [searchAreas, matchedQuery, matchedFrom, limits.areas],
  );
  const searchSpots = spots?.search;
  const spotMatches = useMemo(
    () =>
      searchSpots && matchedQuery.trim() !== ''
        ? (searchSpots(matchedQuery, matchedFrom)?.slice(0, limits.results) ?? null)
        : [],
    [searchSpots, matchedQuery, matchedFrom, limits.results],
  );
  const isStillLooking =
    spotMatches === null || [landmarks.status, areas?.status, spots?.status].includes('loading');
  // The same rows while none of their parts change: the studio's groups (useStudioSearchResults)
  // are worked out from them, and a key's own render, an arrow key or focus changes none of them.
  const rows = useMemo(
    () =>
      matched
        ? searchRowsOf(matched, areaMatches, spotMatches ?? [], (place) => ({
            vehicles: placeVehicles(place, directionsAt),
            note: noteOf(place),
          }))
        : [],
    [matched, areaMatches, spotMatches, directionsAt, noteOf],
  );
  return { rows, isStillLooking };
}

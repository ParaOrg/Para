import { useMemo } from 'react';

import type { SpotMatch, SpotSource } from '@/features/routes/search/spot-source';

import { parsePastedLocation } from './pasted-location';

/** The id of the "Go to this spot" row, apart from every store's, so no credit is asked for it. */
const PASTED_SPOT_ID = 'pasted-location';

/** "14.59880, 120.98440": latitude first, as it was pasted, to about a metre. */
const coordinatesLabel = ([lng, lat]: readonly [number, number]): string =>
  `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

/**
 * The studio's spot search, a pasted location taking the stores' place: coordinates or a map link list one
 * "Go to this spot" row, which only moves the camera. A link that can't be read, or a point outside
 * the Philippines, lists nothing and answers "still looking" (null), so place search does not call
 * it a place it can't find: the studio says what is wrong under the results (StudioSearchFooter).
 * Anything else is searched as a name, as before.
 */
export function searchWithPastedLocation(search: SpotSource['search']): SpotSource['search'] {
  return (query, from): SpotMatch[] | null => {
    const pasted = parsePastedLocation(query);
    if (!pasted) return search(query, from);
    if (pasted.status !== 'found') return null;
    const spot = {
      id: PASTED_SPOT_ID,
      label: 'Go to this spot',
      detail: coordinatesLabel(pasted.point),
      point: pasted.point,
    };
    return [{ spot, distanceM: null }];
  };
}

/**
 * The studio's spots with the "Go to this spot" row (after any place or landmark the text names, as place search lists spots last), searched by a function that stays
 * the same while the stores' does (place search's rows memo keys on it); the stores' credit is
 * asked for the stores listed only.
 */
export function useWithPastedLocation(spots: SpotSource): SpotSource {
  const { search, credit } = spots;
  const withPasted = useMemo(() => searchWithPastedLocation(search), [search]);
  return {
    ...spots,
    search: withPasted,
    credit: (listed) => credit(listed.filter((spot) => spot.id !== PASTED_SPOT_ID)),
  };
}

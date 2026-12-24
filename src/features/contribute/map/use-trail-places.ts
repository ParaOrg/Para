import { useEffect, useState } from 'react';

import { retryingImport } from '@/shared/utils/retrying-import';

import type { PlaceOf } from './trail-marks';

/** The names' reader, off the page's opening path: fetched ahead with the recording screens. */
export const loadTrailPlaces = retryingImport(() => import('./trail-places'));

/**
 * The places of a trail's flagged stops, read once there is one. Null until then, and when they
 * could not be read: the next flag asks again.
 */
export function useTrailPlaces(flagCount: number): PlaceOf | null {
  const [placeOf, setPlaceOf] = useState<PlaceOf | null>(null);
  useEffect(() => {
    if (flagCount === 0 || placeOf) return;
    let isLeft = false;
    loadTrailPlaces()
      .then(({ readTrailPlaces }) => readTrailPlaces())
      .then((read) => {
        if (!isLeft) setPlaceOf(() => read);
      })
      .catch((error: unknown) => {
        console.warn("The flagged stops' places could not be read; the map shows none.", error);
      });
    return () => {
      isLeft = true;
    };
  }, [flagCount, placeOf]);
  return placeOf;
}

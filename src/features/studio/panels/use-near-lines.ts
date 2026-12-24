import { useEffect, useState } from 'react';

import type { DirectionRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { withLinesNear } from '../data/lines-near';

/**
 * Every direction, those an outline at `ring` can reach read in full
 * (withLinesNear). Null until they are in; a failed read is told to
 * `onError`, in the panel's words.
 */
export function useNearLines(
  ring: LngLat[],
  directions: DirectionRow[],
  onError: (message: string) => void,
): DirectionRow[] | null {
  const [lined, setLined] = useState<DirectionRow[] | null>(null);
  useEffect(() => {
    let live = true;
    withLinesNear([ring], directions).then(
      (all) => {
        if (live) setLined(all);
      },
      (e: unknown) =>
        live &&
        onError(
          `Couldn't read the lines near this outline: ${e instanceof Error ? e.message : String(e)}`,
        ),
    );
    return () => {
      live = false;
    };
  }, [ring, directions, onError]);
  return lined;
}

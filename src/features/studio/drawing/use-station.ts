import { useCallback, useRef, useState } from 'react';

import type { StationEntryPoints } from './station-entry-points';
import type { useSelection } from './use-selection';

/**
 * The train's or ferry's station whose box is open, its line and its entry points; null for any
 * other drawing. `stationRef` is what the drawing's parts read, written with the state.
 */
export function useStation({
  entryPointRef,
  select,
}: Pick<ReturnType<typeof useSelection>, 'entryPointRef' | 'select'>) {
  const [station, setStation] = useState<StationEntryPoints | null>(null);
  const stationRef = useRef<StationEntryPoints | null>(null);
  /** The station as it becomes; an entry point selected and now gone is let go. */
  const writeStation = useCallback(
    (next: StationEntryPoints | null) => {
      const id = entryPointRef.current;
      if (id !== null && !next?.points.some((point) => point.id === id)) select(null);
      stationRef.current = next;
      setStation(next);
    },
    [entryPointRef, select],
  );
  return { station, stationRef, writeStation };
}

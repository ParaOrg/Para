import type { MapLibreMap } from 'maplibre-gl';
import { useCallback, useRef, useState } from 'react';

import type { StationEntryPoints } from './station-entry-points';
import { ADD_ID, focusedEntryPoint, useFocusAfter } from './use-focus-after';
import type { useSelection } from './use-selection';

/**
 * The train's or ferry's station whose box is open, its line and its entry points; null for any
 * other drawing. `stationRef` is what the drawing's parts read, written with the state;
 * `focusAfter` asks for the focus once what was written is on the page.
 */
export function useStation(
  map: MapLibreMap | null,
  { entryPointRef, select }: Pick<ReturnType<typeof useSelection>, 'entryPointRef' | 'select'>,
) {
  const [station, setStation] = useState<StationEntryPoints | null>(null);
  const stationRef = useRef<StationEntryPoints | null>(null);
  const focusAfter = useFocusAfter(map);
  /** The station as it becomes; an entry point selected and now gone is let go, its focus moved on. */
  const writeStation = useCallback(
    (next: StationEntryPoints | null) => {
      const isGone = (id: string | null) =>
        id !== null && !next?.points.some((point) => point.id === id);
      if (isGone(entryPointRef.current)) select(null);
      if (next && stationRef.current && isGone(focusedEntryPoint())) focusAfter([ADD_ID]);
      stationRef.current = next;
      setStation(next);
    },
    [entryPointRef, select, focusAfter],
  );
  return { station, stationRef, writeStation, focusAfter };
}

export type StationHeld = ReturnType<typeof useStation>;

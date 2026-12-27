import type { MapLibreMap } from 'maplibre-gl';
import { useState, type RefObject } from 'react';

import { roomBeside } from '@/features/routes/map/sheet-room';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';
import type { LngLat } from '@/shared/utils/geo';

import { fitToLine } from '../common/fit-to-line';

/** A phone's sheet opens on the search and its first rows, with the map in sight over it. */
const OPENS_AT = 0.7;
/** And on a chosen route lower, for its line to show. */
const CHOSEN_AT = 0.55;

/**
 * What a "start from" picker is at: what is typed, the routes near the map's centre if those were
 * asked for, the row pointed at and the route chosen. Choosing one takes the camera to it, clear
 * of the panel; pointing at one leaves the camera alone.
 */
export function useStartPicker<TRoute>(
  map: MapLibreMap | null,
  sheetRef: RefObject<HTMLElement | null>,
) {
  const [query, setQuery] = useState('');
  const [near, setNear] = useState<TRoute[] | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [chosen, setChosen] = useState<TRoute | null>(null);
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const [snap, setSnap] = useState<SheetHeight['snap']>(OPENS_AT);

  return {
    query,
    setQuery,
    near,
    showNear: (routes: TRoute[]) => {
      setNear(routes);
      setQuery('');
    },
    isAsked: query.trim() !== '' || near !== null,
    pointed,
    setPointed,
    chosen,
    choose: (id: string, route: TRoute, line: readonly LngLat[]) => {
      if (map)
        fitToLine(map, line, {
          padding: roomBeside(map.getContainer(), sheetRef.current, CHOSEN_AT),
        });
      setSnap(CHOSEN_AT);
      setPointed(null);
      setReturnTo(id);
      setChosen(route);
    },
    unchoose: () => {
      setSnap(OPENS_AT);
      setChosen(null);
    },
    /** The row the list comes back to. */
    returnTo,
    height: { snap, onSnap: setSnap },
  };
}

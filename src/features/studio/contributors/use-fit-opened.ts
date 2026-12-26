import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { fitRoom, type PanelPlace } from './fit-room';
import { setOwnOverview } from '../common/own-overview';
import type { Contribution } from '../data/contributions-read';

interface FitOpenedOptions {
  map: MapLibreMap | null;
  /** The recording opened, or null. */
  opened: Contribution | null;
  panel: PanelPlace;
  isStripAtFoot: boolean;
}

/** The camera onto the recording opened, as it opens, and again by the map's Overview tool. */
export function useFitOpened({ map, opened, panel, isStripAtFoot }: FitOpenedOptions): void {
  const openedId = opened?.id ?? null;
  // By its numbers: the list read again can give the same box as another array, and the map would
  // go back to the recording from wherever the editor had moved it.
  const [west, south, east, north] = opened?.box ?? [];
  useEffect(() => {
    if (!map || openedId === null) return;
    if (west === undefined || south === undefined || east === undefined || north === undefined)
      return;
    const sw: LngLat = [west, south];
    const ne: LngLat = [east, north];
    const fit = (duration: number) => {
      const padding = fitRoom(panel, map.getContainer().clientHeight, isStripAtFoot);
      map.fitBounds([sw, ne], { padding, maxZoom: 16, duration });
    };
    fit(0);
    return setOwnOverview(() => fit(700));
  }, [map, openedId, west, south, east, north, panel, isStripAtFoot]);
}

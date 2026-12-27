import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { fitRoom } from './fit-room';
import type { PanelPlace } from './use-panel-place';
import { footRoom, panelRoom } from '../common/draw-room';
import { setOwnOverview } from '../common/own-overview';
import type { Contribution } from '../data/contributions-read';

/** How far the strip's card and its margin stand over the map's foot (map-foot.tsx). */
const STRIP_FOOT_PX = 168;

interface FitOpenedOptions {
  map: MapLibreMap | null;
  /** The recording opened, or null. */
  opened: Contribution | null;
  place: PanelPlace;
}

/** The camera onto the recording opened, as it opens, and again by the map's Overview tool. */
export function useFitOpened({ map, opened, place: { isPhone, strip } }: FitOpenedOptions): void {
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
      const { clientWidth: width, clientHeight: height } = map.getContainer();
      // As the page measures them: the panel may be folded away, and a phone's sheet pulled up.
      // The strip only comes once the trail is read, after this: its room is kept for it.
      const foot = Math.max(footRoom(map), strip === null ? 0 : STRIP_FOOT_PX);
      const taken = { left: panelRoom(map), foot, hasMapCard: strip === 'beside' };
      const padding = fitRoom({ width, height }, taken);
      map.fitBounds([sw, ne], { padding, maxZoom: 16, duration });
    };
    fit(0);
    return setOwnOverview(() => fit(700));
  }, [map, openedId, west, south, east, north, isPhone, strip]);
}

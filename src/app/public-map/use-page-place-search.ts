import type { MapLibreMap } from 'maplibre-gl';

import { fitArea } from '@/features/routes/map/area-outline';
import { lookAt } from '@/features/routes/map/look-at';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { HintuanNearHere } from '@/features/routes/model/landmark-goal';
import type { Direction } from '@/features/routes/model/routes';
import type { Landmark } from '@/features/routes/published/landmark-file-schema';
import type { SearchRow } from '@/features/routes/search/search-rows';
import { useAreaBoundary } from '@/features/routes/search/use-area-boundary';
import { usePlaceSearch } from '@/features/routes/search/use-place-search';
import { useStreetSpots } from '@/features/routes/search/use-street-spots';
import type { LngLat } from '@/shared/utils/geo';

import type { SearchField } from './use-search-field';

/** What the page gives place search: what it searches, and what a pick opens on the page. */
export interface PagePlaceSearchInputs {
  hotspots: readonly Hotspot[];
  directionsAt: (hotspotId: string) => readonly Direction[];
  whereNow: () => LngLat | null;
  onPick: (hotspot: Hotspot) => void;
  /** "Go here" on a hintuan near a landmark (place search ticket 07). */
  onGoHere: (landmark: Landmark, near: readonly HintuanNearHere[], hintuan: Hotspot) => void;
  /** The search started over: a landmark's "Go here" is let go. */
  onSearchRestart: () => void;
}

/**
 * Place search on the public map (usePlaceSearch), with its areas and streets: a pick opens what
 * it names on the map, an area's outline or the camera on a street, and then lets the field go
 * (afterPick). `onPicked` hears every row picked, for Recents.
 */
export function usePagePlaceSearch(
  map: MapLibreMap | null,
  search: SearchField,
  inputs: PagePlaceSearchInputs,
  onPicked: (row: SearchRow) => void,
) {
  const { afterPick } = search;
  const area = useAreaBoundary({ map });
  const streets = useStreetSpots((spot) => {
    if (spot.box) fitArea(map, spot.box);
    else lookAt(map, spot.point);
    afterPick();
  });
  const found = usePlaceSearch({
    ...inputs,
    onPick: (hotspot) => {
      inputs.onPick(hotspot);
      afterPick();
    },
    onLookAt: (point) => {
      lookAt(map, point);
      afterPick();
    },
    areas: {
      ...area.areas,
      onPick: (picked) => {
        area.areas.onPick(picked);
        afterPick();
      },
    },
    spots: streets,
    onPicked,
    field: { query: search.query, onQueryChange: search.setQuery },
  });
  return { found, area, streets };
}

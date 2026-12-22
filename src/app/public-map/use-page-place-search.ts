import type { MapLibreMap } from 'maplibre-gl';

import { fitArea } from '@/features/routes/map/area-outline';
import { lookAt } from '@/features/routes/map/look-at';
import type { Hotspot, HotspotLink } from '@/features/routes/model/hotspots';
import type { HintuanNearHere } from '@/features/routes/model/landmark-goal';
import type { ModePicks } from '@/features/routes/model/mode-filter';
import type { Direction } from '@/features/routes/model/routes';
import type { Landmark } from '@/features/routes/published/landmark-file-schema';
import type { CommuterResult } from '@/features/routes/search/commuter-groups';
import type { RouteMatch } from '@/features/routes/search/route-search';
import { useAreaBoundary } from '@/features/routes/search/use-area-boundary';
import { useCommuterResults } from '@/features/routes/search/use-commuter-results';
import { usePlaceSearch } from '@/features/routes/search/use-place-search';
import { useStreetSpots } from '@/features/routes/search/use-street-spots';
import type { LngLat } from '@/shared/utils/geo';

import type { SearchField } from './use-search-field';

/** What the page gives place search: what it searches, and what a pick opens on the page. */
export interface PagePlaceSearchInputs {
  hotspots: readonly Hotspot[];
  /** The map's routes, and the kinds of ride its filter keeps: a route it hides is not found. */
  directions: readonly Direction[];
  modePicks: ModePicks;
  /** Where each direction stops. */
  links: readonly HotspotLink[];
  whereNow: () => LngLat | null;
  onPick: (hotspot: Hotspot) => void;
  /** A route picked: its cards, one for each way round. */
  onPickRoute: (routeId: string) => void;
  /** "Go here" on a hintuan near a landmark (place search ticket 07). */
  onGoHere: (landmark: Landmark, near: readonly HintuanNearHere[], hintuan: Hotspot) => void;
  /** The search started over: a landmark's "Go here" is let go. */
  onSearchRestart: () => void;
}

/** What hears a pick: any row (Recents), and a route (its cards' "‹ Results"). */
interface PickListeners {
  onPicked: (result: CommuterResult) => void;
  onRoutePicked: (route: RouteMatch) => void;
}

/**
 * Place search on the public map (usePlaceSearch), with its areas and streets, in the commuter's
 * groups with the routes (useCommuterResults): a pick opens what it names on the map, a route's
 * cards, an area's outline or the camera on a street, and then lets the field go (afterPick). A
 * route keeps the text typed, for "‹ Results"; any other pick empties the field.
 */
export function usePagePlaceSearch(
  map: MapLibreMap | null,
  search: SearchField,
  inputs: PagePlaceSearchInputs,
  { onPicked, onRoutePicked }: PickListeners,
) {
  const { query, setQuery, afterPick } = search;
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
    field: { query, onQueryChange: setQuery },
  });
  const pick = (result: CommuterResult) => {
    onPicked(result);
    if (result.type !== 'route') {
      found.handlePick(result);
      return;
    }
    found.closeLandmark(); // As any other pick does (usePlaceSearch).
    onRoutePicked(result.match);
    inputs.onPickRoute(result.match.routeId);
    afterPick();
  };
  const results = useCommuterResults({
    query,
    rows: found.rows,
    isStillLooking: found.isStillLooking,
    hasFailedFor: found.hasFailedFor,
    directions: inputs.directions,
    hotspots: inputs.hotspots,
    modePicks: inputs.modePicks,
    onPick: pick,
    onEscape: found.handleEscape,
  });
  return { found, results, area, pick };
}

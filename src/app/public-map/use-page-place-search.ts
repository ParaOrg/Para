import type { MapLibreMap } from 'maplibre-gl';

import { showPlace } from '@/features/routes/map/place-camera';
import type { Hotspot, HotspotLink } from '@/features/routes/model/hotspots';
import type { ModePicks } from '@/features/routes/model/mode-filter';
import type { Direction } from '@/features/routes/model/routes';
import { outlineOf } from '@/features/routes/search/area-hotspots';
import type { CommuterResult } from '@/features/routes/search/commuter-groups';
import { commuterRowFacts } from '@/features/routes/search/commuter-row-facts';
import {
  hintuansNearPlace,
  nearStateOf,
  placeSpot,
  stationsMarked,
} from '@/features/routes/search/place-near';
import type { RouteMatch } from '@/features/routes/search/route-search';
import type { SearchRow } from '@/features/routes/search/search-rows';
import { useAreaBoundary } from '@/features/routes/search/use-area-boundary';
import { useCommuterResults } from '@/features/routes/search/use-commuter-results';
import { usePlaceSearch } from '@/features/routes/search/use-place-search';
import { useStreetSpots } from '@/features/routes/search/use-street-spots';
import type { LngLat } from '@/shared/utils/geo';

import type { SearchField } from './use-search-field';
import type { PickedPlace } from './use-search-pick';

/** What the page gives place search: what it searches, and what a pick opens on the page. */
export interface PagePlaceSearchInputs {
  hotspots: readonly Hotspot[];
  /** The map's routes, and the kinds of ride its filter keeps: a route it hides is not found. */
  directions: readonly Direction[];
  modePicks: ModePicks;
  /** Where each direction stops. */
  links: readonly HotspotLink[];
  whereNow: () => LngLat | null;
  /** A place picked, of any kind: its card. */
  onPickPlace: (place: PickedPlace) => void;
  /** A route picked: its cards, one for each way round. */
  onPickRoute: (routeId: string) => void;
}

/** What hears a pick: any row (Recents, the list put away), and a route (its cards' "‹ Results"). */
interface PickListeners {
  onPicked: (result: CommuterResult) => void;
  onRoutePicked: (route: Pick<RouteMatch, 'routeId' | 'name'>) => void;
}

/**
 * Place search on the public map (usePlaceSearch), with its areas and streets, in the commuter's
 * groups with the routes (useCommuterResults): a pick opens a route's cards, or the camera on a
 * place, an area outlined, and its card; and then lets the field go (afterPick), the text typed
 * kept for the way back to the results.
 */
export function usePagePlaceSearch(
  map: MapLibreMap | null,
  search: SearchField,
  inputs: PagePlaceSearchInputs,
  { onPicked, onRoutePicked }: PickListeners,
) {
  const { query, setQuery, afterPick } = search;
  const area = useAreaBoundary({ map });
  const spots = useStreetSpots();
  const found = usePlaceSearch({
    ...inputs,
    areas: area.areas,
    spots,
    field: { query, onQueryChange: setQuery },
  });
  const pickRoute = (route: Pick<RouteMatch, 'routeId' | 'name'>) => {
    onRoutePicked(route);
    inputs.onPickRoute(route.routeId);
  };
  const pick = (result: CommuterResult) => {
    onPicked(result);
    if (result.type === 'route') pickRoute(result.match);
    else {
      // From Recents or a chip nothing was typed: the card's words need the area index, and a
      // street's hintuans the landmark file.
      area.areas.ask();
      if (result.type === 'spot') found.landmarks.ask();
      if (result.type === 'area') area.show(result.match.area);
      showPlace(map, placeSpot(result), search.isFloating);
      inputs.onPickPlace({ row: result, name: commuterRowFacts(result, []).label });
    }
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
  /**
   * A picked place's own stations with their entrances, and the hintuans near it: null while they
   * can't be told yet, and what asks again.
   */
  const nearPlace = (row: SearchRow) => {
    const { state, retry } = found.landmarks;
    const landmarks = state.status === 'ready' ? state.landmarks.landmarks : [];
    const outline = outlineOf(row, area.boundary);
    const nearState = nearStateOf(row, inputs.directions.length > 0, state.status, outline);
    const stations = stationsMarked(row, inputs.hotspots);
    if (nearState === 'waiting') return { near: null, stations };
    const edge = typeof outline === 'object' ? outline : null;
    const askAgain = row.type === 'area' ? area.control.onRetry : retry;
    return {
      stations,
      near: hintuansNearPlace(row, inputs.hotspots, found.directionsAt, landmarks, edge),
      onRetry: nearState === 'incomplete' ? askAgain : undefined,
    };
  };
  const { hotspots, directions, links } = inputs;
  /** What Go here looks for a start through: what this search has read, never read twice. */
  const sources = {
    hotspots,
    directions,
    links,
    areas: area.areas,
    spots,
    landmarks: found.landmarks,
  };
  return { found, results, area, sources, pick, pickRoute, nearPlace };
}

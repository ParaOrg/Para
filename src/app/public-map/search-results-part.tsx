import type { MapLibreMap } from 'maplibre-gl';
import { useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';

import { fitArea } from '@/features/routes/map/area-outline';
import { LandmarkPin } from '@/features/routes/map/landmark-pin';
import { lookAt } from '@/features/routes/map/look-at';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { HintuanNearHere } from '@/features/routes/model/landmark-goal';
import type { Direction } from '@/features/routes/model/routes';
import type { Landmark } from '@/features/routes/published/landmark-file-schema';
import { AreaBoundary } from '@/features/routes/search/area-boundary';
import { PlaceSearchResults, resultId } from '@/features/routes/search/place-search-results';
import { RoutesNearHere } from '@/features/routes/search/routes-near-here';
import { useAreaBoundary } from '@/features/routes/search/use-area-boundary';
import { usePlaceSearch } from '@/features/routes/search/use-place-search';
import { useStreetSpots } from '@/features/routes/search/use-street-spots';
import type { LngLat } from '@/shared/utils/geo';

import { BoundarySpot } from './boundary-spot';
import { useClosingList } from './use-closing-list';
import type { SearchField } from './use-search-field';

interface SearchResultsPartProps {
  map: MapLibreMap | null;
  hotspots: readonly Hotspot[];
  directionsAt: (hotspotId: string) => readonly Direction[];
  whereNow: () => LngLat | null;
  onPick: (hotspot: Hotspot) => void;
  /** "Go here" on a hintuan near a landmark (place search ticket 07). */
  onGoHere: (landmark: Landmark, near: readonly HintuanNearHere[], hintuan: Hotspot) => void;
  /** The search started over: a landmark's "Go here" is let go. */
  onSearchRestart: () => void;
  /** The update card is up: "Hide boundary" stands under it on a wide map. */
  isUnderUpdate: boolean;
  /** The page's field (useSearchField): what is typed, and where the list goes. */
  search: SearchField;
}

/**
 * The commuter's search behind the field, fetched on the field's first focus: Para's places, the
 * areas, the landmarks and the streets (usePlaceSearch), drawn in the first card's place (the
 * page's `bodyAt`: a phone's raised sheet, the wide map's panel). Escape closes the list, a second
 * empties the field. A landmark's pin, an area's outline with "Hide boundary" and the street's
 * camera are drawn on the map.
 */
export function SearchResultsPart({
  map,
  isUnderUpdate,
  search,
  ...inputs
}: SearchResultsPartProps) {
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
    field: { query: search.query, onQueryChange: search.setQuery },
  });
  const { query, rows, landmark, isOpen, hasList } = found;
  const { isListShown, keyDown } = useClosingList(query, found.handleKeyDown);
  // A source still loading or failed says so under the rows, even with none listed yet.
  const spotStatus = streets.statusFor?.(query) ?? streets.status;
  const isSourcePending = [found.landmarks.state.status, area.areas.status, spotStatus].some(
    (status) => status !== 'ready',
  );
  const isListUp = isOpen && isListShown && (hasList || isSourcePending);
  const listId = isListShown && hasList ? found.listId : undefined;
  const hasContent = isListUp || (!isOpen && !!landmark) || (isListShown && !!found.emptyMessage);

  const { keysRef, onCombo } = search;
  useLayoutEffect(() => {
    keysRef.current = { change: found.handleQueryChange, keyDown };
  });
  useLayoutEffect(() => () => void (keysRef.current = null), [keysRef]);
  const activeId =
    listId && found.activeIndex >= 0 ? resultId(listId, found.activeIndex) : undefined;
  useLayoutEffect(
    () => onCombo({ listId, activeId, hasContent }),
    [onCombo, listId, activeId, hasContent],
  );

  const body = (
    <div className="flex flex-col gap-2 px-4 pb-4">
      {isListUp && (
        <PlaceSearchResults
          id={found.listId}
          rows={rows}
          activeIndex={found.activeIndex}
          landmarks={found.landmarks.state}
          areas={area.areas}
          spots={{ ...streets, status: spotStatus }}
          onPick={found.handlePick}
          onRetry={found.landmarks.retry}
        />
      )}
      {!isOpen && landmark && (
        <RoutesNearHere
          landmark={landmark}
          near={found.near}
          directionsAt={inputs.directionsAt}
          onPick={found.handlePickHintuan}
          onGoHere={found.handleGoHere}
          onClose={found.closeLandmark}
        />
      )}
      {isListShown && found.emptyMessage && (
        <p className="py-3 text-base-lower text-text-secondary">{found.emptyMessage}</p>
      )}
    </div>
  );
  return (
    <>
      {search.bodyAt && createPortal(body, search.bodyAt)}
      {map && !isOpen && landmark && (
        <LandmarkPin key={landmark.id} map={map} at={landmark.point} />
      )}
      <BoundarySpot isUnderUpdate={isUnderUpdate}>
        <AreaBoundary map={map} {...area.control} onReturnFocus={search.returnFocus} />
      </BoundarySpot>
      {/* Mounted while the search is, so a screen reader hears its text change. */}
      <p role="status" className="sr-only">
        {found.announcement}
      </p>
    </>
  );
}

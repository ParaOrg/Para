import type { MapLibreMap } from 'maplibre-gl';
import { createPortal } from 'react-dom';

import { LandmarkPin } from '@/features/routes/map/landmark-pin';
import { centerOf } from '@/features/routes/map/look-at';
import { AreaBoundary } from '@/features/routes/search/area-boundary';
import { BeforeTyping } from '@/features/routes/search/before-typing';
import { PlaceSearchResults, resultId } from '@/features/routes/search/place-search-results';
import { RoutesNearHere } from '@/features/routes/search/routes-near-here';
import { useBeforeTyping } from '@/features/routes/search/use-before-typing';
import { useRecentPicks } from '@/features/routes/search/use-recent-picks';
import type { LngLat } from '@/shared/utils/geo';

import { BoundarySpot } from './boundary-spot';
import { useClosingList } from './use-closing-list';
import { usePagePlaceSearch, type PagePlaceSearchInputs } from './use-page-place-search';
import { useSearchAnswer } from './use-search-answer';
import type { SearchField } from './use-search-field';
import { useSearchFocus } from './use-search-focus';

interface SearchResultsPartProps extends PagePlaceSearchInputs {
  map: MapLibreMap | null;
  /** The update card is up: "Hide boundary" stands under it on a wide map. */
  isUnderUpdate: boolean;
  /** The page's field (useSearchField): what is typed, and where the list goes. */
  search: SearchField;
  /** The commuter's first fix since location came on (useCommuterWhere); null with it off. */
  whereFix: LngLat | null;
}

/**
 * The commuter's search behind the field, fetched on the field's first focus: with nothing typed
 * the chips and Recents (BeforeTyping), then Para's places, the areas, the landmarks and the
 * streets (usePlaceSearch), drawn in the first card's place (the page's `bodyAt`: a phone's raised
 * sheet, the wide map's panel). Escape closes the list, a second empties the field. A landmark's
 * pin, an area's outline with "Hide boundary" and the street's camera are drawn on the map.
 */
export function SearchResultsPart({
  map,
  isUnderUpdate,
  search,
  whereFix,
  ...inputs
}: SearchResultsPartProps) {
  const recents = useRecentPicks(inputs.hotspots);
  const { found, area, streets } = usePagePlaceSearch(map, search, inputs, recents.remember);
  const { query, rows, landmark, isOpen, hasList } = found;
  const { isListShown, keyDown } = useClosingList(query, found.handleKeyDown);
  const focus = useSearchFocus(search.fieldRef, search.bodyAt);
  const typing = useBeforeTyping({
    query,
    // A phone's chips and Recents are the raised sheet's; a wide map's, the focused field's.
    isEngaged: search.isFloating ? focus.isIn : search.isRaised,
    wakes: focus.wakes,
    isFloating: search.isFloating,
    hotspots: inputs.hotspots,
    recents,
    landmarks: found.landmarks,
    whereNow: inputs.whereNow,
    centreNow: () => centerOf(map),
    whereFix,
    canListNear: map !== null || whereFix !== null,
    onPick: found.handlePick,
    focusField: () => search.fieldRef.current?.focus(),
  });
  // A source still loading or failed says so under the rows, even with none listed yet.
  const spotStatus = streets.statusFor?.(query) ?? streets.status;
  const isSourcePending = [found.landmarks.state.status, area.areas.status, spotStatus].some(
    (status) => status !== 'ready',
  );
  const isListUp = isOpen && isListShown && (hasList || isSourcePending);
  const typedList = isListShown && hasList ? found.listId : undefined;
  const listId = typing.isShown ? typing.shownListId : typedList;
  const activeAt = typing.isShown ? typing.activeIndex : found.activeIndex;
  const hasContent =
    typing.isShown || isListUp || (!isOpen && !!landmark) || (isListShown && !!found.emptyMessage);
  useSearchAnswer(
    search,
    {
      change: found.handleQueryChange,
      keyDown: (event) => {
        if (!typing.keyDown(event)) keyDown(event);
      },
    },
    {
      listId,
      activeId: listId && activeAt >= 0 ? resultId(listId, activeAt) : undefined,
      hasContent,
    },
  );

  const body = typing.isShown ? (
    <BeforeTyping typing={typing} />
  ) : (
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
        {typing.isShown ? typing.notice : found.announcement}
      </p>
    </>
  );
}

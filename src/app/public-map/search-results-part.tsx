import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';
import { createPortal } from 'react-dom';

import { LandmarkPin } from '@/features/routes/map/landmark-pin';
import { centerOf } from '@/features/routes/map/look-at';
import { AreaBoundary } from '@/features/routes/search/area-boundary';
import { BeforeTyping } from '@/features/routes/search/before-typing';
import { LocationOffPill } from '@/features/routes/search/location-off-pill';
import { resultId } from '@/features/routes/search/result-id';
import { useBeforeTyping } from '@/features/routes/search/use-before-typing';
import { useRecentPicks } from '@/features/routes/search/use-recent-picks';
import type { LngLat } from '@/shared/utils/geo';

import { BoundarySpot } from './boundary-spot';
import { ResultsSheetHead } from './results-sheet-head';
import { TypedResults } from './typed-results';
import { useBackToResults } from './use-back-to-results';
import { useClosingList } from './use-closing-list';
import { useLocationOffPill } from './use-location-off-pill';
import { usePagePlaceSearch, type PagePlaceSearchInputs } from './use-page-place-search';
import { useSearchAnswer } from './use-search-answer';
import type { SearchField } from './use-search-field';
import { useSearchFocus } from './use-search-focus';
import { useSearchNotice } from './use-search-notice';

interface SearchResultsPartProps extends PagePlaceSearchInputs {
  map: MapLibreMap | null;
  /** The update card is up: "Hide boundary" stands under it on a wide map. */
  isUnderUpdate: boolean;
  /** The page's field (useSearchField): what is typed, and where the list goes. */
  search: SearchField;
  /** The commuter's first fix since location came on (useCommuterWhere); null with it off. */
  whereFix: LngLat | null;
  /** Whether the browser already allows location, and asking for it as the locate button does. */
  location: { isGranted: () => Promise<boolean>; turnOn: () => void };
  /** "‹ Results": the picked route's cards closed. */
  onCloseCards: () => void;
}

/**
 * The commuter's search behind the field, fetched on the field's first focus: with nothing typed
 * the chips and Recents (BeforeTyping), "Location is off" over them once a visit, then the results in their groups (TypedResults), drawn in
 * the first card's place (the page's `bodyAt`: a phone's raised sheet, the wide map's panel).
 * Escape closes the list, a second empties the field. A route picked puts the list away for its
 * cards, whose "‹ Results" is drawn here too (`headAt`). A landmark's pin, an area's outline with
 * "Hide boundary" and the street's camera are drawn on the map.
 */
export function SearchResultsPart(props: SearchResultsPartProps) {
  const { map, isUnderUpdate, search, whereFix, location, onCloseCards, ...inputs } = props;
  const { query, bodyAt, fieldRef, isFloating } = search;
  const [routeName, setRouteName] = useState('');
  const recents = useRecentPicks(inputs.hotspots, inputs.directions);
  const focus = useSearchFocus(fieldRef, bodyAt);
  const list = useClosingList(query, focus.presses);
  const { found, results, area, pick } = usePagePlaceSearch(map, search, inputs, {
    onPicked: recents.remember,
    onRoutePicked: ({ name }) => {
      setRouteName(name);
      list.close();
    },
  });
  const { landmark } = found;
  const isOpen = query.trim() !== '';
  const back = useBackToResults(search);
  const focusField = () => fieldRef.current?.focus();
  const typing = useBeforeTyping({
    query,
    // A phone's chips and Recents are the raised sheet's; a wide map's, the focused field's.
    isEngaged: isFloating ? focus.isIn : search.isRaised,
    wakes: focus.wakes + back.returns,
    isFloating,
    hotspots: inputs.hotspots,
    recents,
    landmarks: found.landmarks,
    whereNow: inputs.whereNow,
    centreNow: () => centerOf(map),
    whereFix,
    canListNear: map !== null || whereFix !== null,
    onPick: pick,
    focusField,
  });
  const isPillShown = useLocationOffPill(typing.isShown, whereFix !== null, location.isGranted);
  const isListUp = isOpen && list.isListShown;
  const typedListId = isListUp && results.hasList ? results.listId : undefined;
  const listId = typing.isShown ? typing.shownListId : typedListId;
  const activeAt = typing.isShown ? typing.activeIndex : results.activeIndex;
  useSearchAnswer(
    search,
    {
      change: found.handleQueryChange,
      keyDown: (event) => {
        if (!typing.keyDown(event)) list.keyDown(event, results.keyDown);
      },
    },
    {
      listId,
      activeId: listId && activeAt >= 0 ? resultId(listId, activeAt) : undefined,
      hasContent: typing.isShown || isListUp || (!isOpen && !!landmark),
    },
  );
  const handleBack = (isFromKeyboard: boolean) => {
    onCloseCards();
    list.open();
    // Picked in Recents, the route is their first row now.
    const rowId = isOpen
      ? resultId(results.listId, Math.max(results.activeIndex, 0))
      : resultId(typing.listId, 0);
    back.goBack(rowId, isFromKeyboard);
  };
  const notice = useSearchNotice({
    typing,
    isLocationOffShown: isPillShown,
    hasFailed: isListUp && results.hasFailed,
    isFailureShown: results.outcome === 'failed',
    // Put away for a route's cards, the list says nothing, though the text stays.
    results: { ...results, isOpen: isListUp, landmark, nearCount: found.near.length },
  });

  const body = typing.isShown ? (
    <>
      {isPillShown && <LocationOffPill onTurnOn={location.turnOn} onFocusField={focusField} />}
      <BeforeTyping typing={typing} />
    </>
  ) : (
    <TypedResults
      search={search}
      placeSearch={{ found, results, area }}
      isListUp={isListUp}
      chips={typing}
    />
  );
  return (
    <>
      {bodyAt && createPortal(body, bodyAt)}
      {search.headAt &&
        createPortal(<ResultsSheetHead title={routeName} onBack={handleBack} />, search.headAt)}
      {map && !isOpen && landmark && (
        <LandmarkPin key={landmark.id} map={map} at={landmark.point} />
      )}
      <BoundarySpot isUnderUpdate={isUnderUpdate}>
        <AreaBoundary map={map} {...area.control} onReturnFocus={search.returnFocus} />
      </BoundarySpot>
      {/* Mounted while the search is, so a screen reader hears its text change. */}
      <p role="status" className="sr-only">
        {notice}
      </p>
    </>
  );
}

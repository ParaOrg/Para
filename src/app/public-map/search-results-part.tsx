import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';
import { createPortal } from 'react-dom';

import { centerOf } from '@/features/routes/map/look-at';
import { BeforeTyping } from '@/features/routes/search/before-typing';
import { LocationOffPill } from '@/features/routes/search/location-off-pill';
import { resultId } from '@/features/routes/search/result-id';
import { useBeforeTyping } from '@/features/routes/search/use-before-typing';
import { useRecentPicks } from '@/features/routes/search/use-recent-picks';
import { useSearchNotice } from '@/features/routes/search/use-search-notice';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';
import type { LngLat } from '@/shared/utils/geo';

import { ResultsSheetHead } from './results-sheet-head';
import type { SearchGoHere } from './search-go-here';
import { SearchPlaceCard } from './search-place-card';
import { TypedResults } from './typed-results';
import { useBackToResults } from './use-back-to-results';
import { useClosingList } from './use-closing-list';
import { useLocationOffPill } from './use-location-off-pill';
import { usePagePlaceSearch, type PagePlaceSearchInputs } from './use-page-place-search';
import { usePickBack } from './use-pick-back';
import { comboOf, useSearchAnswer } from './use-search-answer';
import type { SearchField } from './use-search-field';
import { useSearchFocus } from './use-search-focus';
import type { SearchPick } from './use-search-pick';

interface SearchResultsPartProps extends PagePlaceSearchInputs {
  map: MapLibreMap | null;
  /** The update card is up: what the map says of an area stands under it on a wide map. */
  isUnderUpdate: boolean;
  /** The page's field (useSearchField): what is typed, and where the list goes. */
  search: SearchField;
  /** The place picked and its card's ways to close (useSearchPick), and the card's height. */
  searchPick: SearchPick;
  cardHeight: SheetHeight;
  /** The commuter's first fix since location came on (useCommuterWhere); null with it off. */
  whereFix: LngLat | null;
  /** Whether the browser already allows location, and asking for it as the locate button does. */
  location: { isGranted: () => Promise<boolean>; turnOn: () => void };
  /** "Go here" on the place's card (SearchPlaceCard). */
  goHere: SearchGoHere;
  /** "‹ Results": the picked route's cards closed. */
  onCloseCards: () => void;
}

/**
 * The commuter's search behind the field, fetched on the field's first focus: with nothing typed
 * the chips and Recents (BeforeTyping), "Location is off" over them once a visit, then the results
 * in their groups (TypedResults), drawn in the first card's place (the page's `bodyAt`: a phone's
 * raised sheet, the wide map's panel).
 * Escape closes the list, a second empties the field. A pick puts the list away: a route's for its
 * cards, whose "‹ Results" is drawn here too (`headAt`); a place's for its card (SearchPlaceCard).
 */
export function SearchResultsPart(props: SearchResultsPartProps) {
  const { map, isUnderUpdate, search, searchPick, cardHeight, ...rest } = props;
  const { whereFix, location, onCloseCards, goHere, ...inputs } = rest;
  const { query, bodyAt, fieldRef, isFloating } = search;
  const [routeName, setRouteName] = useState('');
  const recents = useRecentPicks(inputs.hotspots, inputs.directions);
  const focus = useSearchFocus(fieldRef, bodyAt);
  const list = useClosingList(query, focus.presses);
  const placeSearch = usePagePlaceSearch(map, search, inputs, {
    onPicked: (result) => {
      recents.remember(result);
      list.close();
    },
    onRoutePicked: ({ name }) => setRouteName(name),
  });
  const { found, results } = placeSearch;
  const isOpen = query.trim() !== '';
  const back = useBackToResults(search);
  const focusField = () => fieldRef.current?.focus();
  const typing = useBeforeTyping({
    query,
    // A phone's chips and Recents are the raised sheet's; a wide map's, the focused field's.
    // Under a place's card, neither.
    isEngaged: !searchPick.picked && (isFloating ? focus.isIn : search.isRaised),
    wakes: focus.wakes,
    returns: back.returns,
    isCardOpen: search.isCardOpen,
    isFloating,
    hotspots: inputs.hotspots,
    recents,
    landmarks: found.landmarks,
    whereNow: inputs.whereNow,
    centreNow: () => centerOf(map),
    whereFix,
    canListNear: map !== null || whereFix !== null,
    onPick: placeSearch.pick,
    focusField,
  });
  const isPillShown = useLocationOffPill(typing.isShown, whereFix !== null, location.isGranted);
  const isListUp = isOpen && list.isListShown;
  const pickBack = usePickBack(searchPick, {
    openList: list.open,
    rowId: isOpen
      ? resultId(results.listId, Math.max(results.activeIndex, 0))
      : resultId(typing.listId, typing.pickedIndex),
    goBack: back.goBack,
    onCloseCards,
  });
  useSearchAnswer(
    search,
    {
      change: (text) => {
        searchPick.letGo();
        found.handleQueryChange(text);
      },
      keyDown: (event) => {
        if (pickBack.keyDown(event) || typing.keyDown(event)) return;
        list.keyDown(event, results.keyDown);
      },
    },
    comboOf(typing, results, isListUp),
  );
  const notice = useSearchNotice({ typing, isLocationOffShown: isPillShown, isListUp, results });

  const body = typing.isShown ? (
    <>
      {isPillShown && <LocationOffPill onTurnOn={location.turnOn} onFocusField={focusField} />}
      <BeforeTyping typing={typing} />
    </>
  ) : (
    <TypedResults search={search} placeSearch={placeSearch} isListUp={isListUp} chips={typing} />
  );
  return (
    <>
      {bodyAt && createPortal(body, bodyAt)}
      {search.headAt &&
        createPortal(
          <ResultsSheetHead title={routeName} onBack={pickBack.leaveCards} />,
          search.headAt,
        )}
      <SearchPlaceCard
        map={map}
        searchPick={searchPick}
        placeSearch={placeSearch}
        goHere={goHere}
        height={cardHeight}
        isUnderUpdate={isUnderUpdate}
      />
      {/* Mounted while the search is, so a screen reader hears its text change. */}
      <p role="status" className="sr-only">
        {notice}
      </p>
    </>
  );
}

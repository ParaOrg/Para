import { useRef, useState } from 'react';

import { TRIP_OPENS_AT } from '@/features/routes/cards/card-stack';
import { NEARBY_STORY_PLACES } from '@/features/routes/cards/nearby-routes-story-data';
import { HEAD_FIRST } from '@/features/routes/model/departures';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Snap } from '@/shared/ui/sheet-gesture';
import { cn } from '@/shared/utils/cn';
import type { LngLat } from '@/shared/utils/geo';

import { ExploreCards } from './explore-cards';
import { NearbySheet } from './nearby-sheet';
import { SearchPanel } from './search-panel';
import { SearchResultsPart } from './search-results-part';
import { firstCardSearch } from './search-sheet-head';
import { searchPanelTop, sheetTopUnderSearch } from './sheet-top-under-search';
import { tripSheet } from './trip-back-room';
import { useGoHereStart } from './use-go-here-start';
import { useSearchField } from './use-search-field';
import { useSearchPick } from './use-search-pick';

const HINTUANS = NEARBY_STORY_PLACES.map((place) => place.hotspot);
/** The places to board near, and a terminal, which the Terminals chip lists. */
const HOTSPOTS: Hotspot[] = [
  ...HINTUANS,
  { ...HINTUANS[0], id: 'sm-terminal', name: 'SM Fairview Terminal', kind: 'terminal' },
];
const LINKS = NEARBY_STORY_PLACES.flatMap(({ hotspot, directions }) =>
  directions.map(({ id }, sequence) => ({ hotspotId: hotspot.id, directionId: id, sequence })),
);
const DIRECTIONS = NEARBY_STORY_PLACES.flatMap((place) => [...place.directions]);
/** The search's raised height on a story's map, 852 high (raisedSnapOn). */
const RAISED = 1 - 56 / 852;
const NOTHING = () => undefined;
const isAllowed = () => Promise.resolve(true);
const isNotAllowed = () => Promise.resolve(false);
/** Go here over the stories' routes, which go nowhere near: no way there, so no trip to open. */
const GO_HERE = {
  page: {
    index: { directions: DIRECTIONS, hotspots: HOTSPOTS, links: LINKS },
    hotspotsAlong: () => [],
    loadLine: () => Promise.resolve(null),
    isDiscounted: false,
    onOpenWay: NOTHING,
  },
  trip: { sheet: tripSheet(false, false), onBack: NOTHING, onClose: NOTHING, onShown: NOTHING },
};

interface SearchStoryProps {
  /** The first card under the field: the ways to explore, or the routes near. */
  over: 'explore' | 'near';
  /** The map's width class: a phone's 393, or a wide map's. */
  width: string;
  /** The update card up: the wide map's panel and cards step down under it. */
  isUnderUpdate?: boolean;
  /** The offline pill up, with no update card: they step down under that. */
  isUnderOfflinePill?: boolean;
  /** Location off, and not allowed in the browser yet: "Location is off" under the field. */
  isLocationOff?: boolean;
  /** Where the commuter is; null with location off. */
  whereAt?: LngLat | null;
  /** "Turn on" tapped. */
  onTurnOn?: () => void;
  /** A route picked, in the search or on a place's card. */
  onPickRoute?: (routeId: string) => void;
}

/**
 * The commuter's search on a story's map, wired as the page wires it (useSearchField, IdleSheet,
 * CommuterSearch) over the stories' routes near: the field in a phone's first card, or in the
 * wide map's panel over it, and the search behind it, here not fetched apart. A place picked opens
 * its card in the first card's place; a route picked only lets that card go.
 */
export function SearchStory({
  over,
  width,
  isUnderUpdate = false,
  isUnderOfflinePill = false,
  isLocationOff = false,
  whereAt = null,
  onTurnOn = NOTHING,
  onPickRoute = NOTHING,
}: SearchStoryProps) {
  const host = useRef<HTMLDivElement>(null);
  const searchPick = useSearchPick();
  const isCardOpen = searchPick.picked !== null;
  const search = useSearchField(isCardOpen, host, searchPick);
  const [cardSnap, setCardSnap] = useState<Snap>(TRIP_OPENS_AT);
  const [nearSnap, setNearSnap] = useState<Snap>(TRIP_OPENS_AT);
  const sheet = firstCardSearch(search);
  const raise = () => setCardSnap(RAISED);
  const where = { fix: whereAt, turnOn: onTurnOn, note: null };
  const start = useGoHereStart(where, searchPick.isGoHereOpen, raise);
  const handleGoHere = () => {
    raise();
    start.begin(whereAt);
    searchPick.openGoHere(() => setCardSnap(cardSnap));
  };
  return (
    <div
      ref={host}
      data-testid="story-map"
      data-dock-host
      className={cn(
        '@container relative h-[852px] overflow-clip bg-surface-secondary',
        sheetTopUnderSearch(isUnderUpdate, isUnderOfflinePill),
        width,
      )}
    >
      {over === 'explore' && !isCardOpen && <ExploreCards onLocate={NOTHING} search={sheet} />}
      {over === 'near' && (
        <NearbySheet
          hidden={isCardOpen}
          places={NEARBY_STORY_PLACES}
          isFromMiddle={false}
          way={HEAD_FIRST}
          height={search.sheetHeight(nearSnap, setNearSnap)}
          onRoute={NOTHING}
          search={sheet}
        />
      )}
      {search.isFloating && (
        <SearchPanel search={search} topClass={searchPanelTop(isUnderUpdate, isUnderOfflinePill)} />
      )}
      {search.isAsked && (
        <SearchResultsPart
          map={null}
          hotspots={HOTSPOTS}
          directions={DIRECTIONS}
          modePicks={[]}
          links={LINKS}
          whereNow={() => whereAt}
          whereFix={whereAt}
          location={{ isGranted: isLocationOff ? isNotAllowed : isAllowed, turnOn: onTurnOn }}
          searchPick={searchPick}
          cardHeight={{ snap: cardSnap, onSnap: setCardSnap }}
          onPickPlace={searchPick.open}
          onPickRoute={(routeId) => {
            searchPick.letGo();
            onPickRoute(routeId);
          }}
          onCloseCards={NOTHING}
          goHere={{ ...GO_HERE, onOpen: handleGoHere, start }}
          isUnderUpdate={isUnderUpdate}
          search={search}
        />
      )}
    </div>
  );
}

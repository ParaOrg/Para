import type { MapLibreMap } from 'maplibre-gl';
import { useRef, useState } from 'react';

import type { GoHereWay } from '@/features/routes/cards/go-here-steps';
import { PlaceCard } from '@/features/routes/cards/place-card';
import { LandmarkPin } from '@/features/routes/map/landmark-pin';
import { AreaBoundary } from '@/features/routes/search/area-boundary';
import { resultKey } from '@/features/routes/search/commuter-groups';
import { commuterRowFacts } from '@/features/routes/search/commuter-row-facts';
import { placeSpot } from '@/features/routes/search/place-near';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { BoundarySpot } from './boundary-spot';
import { SearchGoHereCards, type SearchGoHere } from './search-go-here';
import type { usePagePlaceSearch } from './use-page-place-search';
import type { SearchPick } from './use-search-pick';

interface SearchPlaceCardProps {
  map: MapLibreMap | null;
  /** The place picked, if one is, and the ways its card closes (useSearchPick). */
  searchPick: Pick<SearchPick, 'picked' | 'back' | 'isGoHereOpen' | 'closeGoHere' | 'way'>;
  goHere: SearchGoHere;
  /** Place search as the page has it (usePagePlaceSearch): the area outlined, the files read. */
  placeSearch: Pick<
    ReturnType<typeof usePagePlaceSearch>,
    'area' | 'sources' | 'pickRoute' | 'nearPlace'
  >;
  height: SheetHeight;
  /** The update card is up: on a wide map an area's failed outline is said under it. */
  isUnderUpdate: boolean;
}

/**
 * The place card of a pick in search (PlaceCard), with what the map shows of it while it is open:
 * its pin and name, and an area's outline. Always mounted, for the outline's live region. "Go here"
 * stands in the card's stead (SearchGoHereCards), the pin kept; the card is kept hidden, so the way
 * back finds it as it was left. A way's trip marks the place itself, so the pin goes once its marks
 * are drawn (GoHereWayMap, fetched).
 */
export function SearchPlaceCard({
  map,
  searchPick,
  goHere,
  placeSearch: { area, sources, pickRoute, nearPlace },
  height,
  isUnderUpdate,
}: SearchPlaceCardProps) {
  const { picked, back, isGoHereOpen, way } = searchPick;
  const card = useRef<HTMLDivElement>(null);
  const [markedWay, setMarkedWay] = useState<GoHereWay | null>(null);
  const focusCard = () => card.current?.focus();
  const isAreaOpen = picked?.row.type === 'area';
  const { boundary, announcement, onRetry } = area.control;
  // Another pick makes both afresh. Siblings, so each has a key of its own: one shared by the two
  // would leave the pin on the map once the card is closed.
  const placeKey = picked && resultKey(picked.row);
  return (
    <>
      <BoundarySpot isUnderUpdate={isUnderUpdate}>
        <AreaBoundary
          map={map}
          boundary={isAreaOpen ? boundary : null}
          announcement={isAreaOpen ? announcement : ''}
          onRetry={onRetry}
          onReturnFocus={focusCard}
        />
      </BoundarySpot>
      {picked && map && (!way || way !== markedWay) && (
        <LandmarkPin
          key={`pin:${placeKey}`}
          map={map}
          at={placeSpot(picked.row).point}
          name={picked.name}
        />
      )}
      {picked && (
        <PlaceCard
          key={`card:${placeKey}`}
          ref={card}
          name={picked.name}
          detail={commuterRowFacts(picked.row, area.areas.list).detail}
          {...nearPlace(picked.row)}
          onGoHere={goHere.onOpen}
          isHidden={isGoHereOpen}
          onFocusCard={focusCard}
          onRoute={pickRoute}
          onBack={back}
          height={height}
        />
      )}
      {picked && (
        <SearchGoHereCards
          map={map}
          place={picked}
          searchPick={searchPick}
          goHere={goHere}
          startSources={sources}
          height={height}
          onMarked={setMarkedWay}
        />
      )}
    </>
  );
}

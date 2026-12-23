import type { MapLibreMap } from 'maplibre-gl';
import { Suspense, useRef, useState } from 'react';

import type { GoHerePage } from '@/features/routes/cards/go-here-body';
import { GoHereTrip } from '@/features/routes/cards/go-here-lazy';
import { GoHereSheet } from '@/features/routes/cards/go-here-sheet';
import type { GoHereTripProps } from '@/features/routes/cards/go-here-trip';
import { PlaceCard } from '@/features/routes/cards/place-card';
import { LandmarkPin } from '@/features/routes/map/landmark-pin';
import type { PlanEnd } from '@/features/routes/model/nearest-para-places';
import { AreaBoundary } from '@/features/routes/search/area-boundary';
import { resultKey } from '@/features/routes/search/commuter-groups';
import { commuterRowFacts } from '@/features/routes/search/commuter-row-facts';
import { placeSpot } from '@/features/routes/search/place-near';
import { boxToOpen } from '@/features/routes/search/search-rows';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { BoundarySpot } from './boundary-spot';
import { GoHereWayMap } from './lazy-parts';
import type { usePagePlaceSearch } from './use-page-place-search';
import type { PickedPlace, SearchPick } from './use-search-pick';

/** "Go here" on the place's card, as the page has it. */
export interface SearchGoHere {
  /** It is pressed; undefined where it cannot be answered: no position, or no routes yet. */
  onOpen: (() => void) | undefined;
  page: GoHerePage;
  /** How the page has a way's trip: its sheet, and its ways out. */
  trip: Omit<GoHereTripProps, 'way' | 'stops' | 'loadLine' | 'isDiscounted'>;
}

/** The place as Go here plans to it: its point, and the Para box it is, when it is one. */
function planEndOf({ row, name }: PickedPlace): PlanEnd {
  const hotspotId = row.type === 'place' ? boxToOpen(row.match).id : undefined;
  return { name, at: placeSpot(row).point, hotspotId };
}

interface SearchPlaceCardProps {
  map: MapLibreMap | null;
  /** The place picked, if one is, and the ways its card closes (useSearchPick). */
  searchPick: Pick<SearchPick, 'picked' | 'back' | 'goHereFrom' | 'closeGoHere' | 'way'>;
  goHere: SearchGoHere;
  /** Place search as the page has it (usePagePlaceSearch): the area outlined, the files read. */
  placeSearch: Pick<ReturnType<typeof usePagePlaceSearch>, 'area' | 'pickRoute' | 'nearPlace'>;
  height: SheetHeight;
  /** The update card is up: on a wide map an area's failed outline is said under it. */
  isUnderUpdate: boolean;
}

/**
 * The place card of a pick in search (PlaceCard), with what the map shows of it while it is open:
 * its pin and name, and an area's outline. Always mounted, for the outline's live region. "Go here"
 * stands in the card's stead (GoHereSheet), the pin kept; the card, and Go here under the trip of a
 * way of its own (GoHereTrip), are kept hidden, so each way back finds them as they were left. That
 * trip marks the place itself, so the pin goes once its marks are drawn (GoHereWayMap, fetched).
 */
export function SearchPlaceCard({
  map,
  searchPick: { picked, back, goHereFrom, closeGoHere, way },
  goHere,
  placeSearch: { area, pickRoute, nearPlace },
  height,
  isUnderUpdate,
}: SearchPlaceCardProps) {
  const card = useRef<HTMLDivElement>(null);
  const [aloudAt, setAloudAt] = useState<HTMLElement | null>(null);
  const [markedWay, setMarkedWay] = useState<typeof way>(null);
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
          isHidden={goHereFrom !== null}
          onFocusCard={focusCard}
          onRoute={pickRoute}
          onBack={back}
          height={height}
        />
      )}
      {/* What Go here says aloud, there with the card so it is there before Go here is. */}
      {picked && (
        <p ref={setAloudAt} role="status" data-testid="go-here-aloud" className="sr-only" />
      )}
      {picked && goHereFrom && (
        <GoHereSheet
          key={`go-here:${placeKey}`}
          place={planEndOf(picked)}
          from={goHereFrom}
          page={goHere.page}
          aloudAt={aloudAt}
          isHidden={way !== null}
          onClose={closeGoHere}
          height={height}
        />
      )}
      {picked && way && (
        <Suspense fallback={null}>
          <GoHereTrip
            way={way}
            stops={{
              hotspots: goHere.page.index.hotspots,
              hotspotsAlong: goHere.page.hotspotsAlong,
            }}
            loadLine={goHere.page.loadLine}
            isDiscounted={goHere.page.isDiscounted}
            {...goHere.trip}
          />
        </Suspense>
      )}
      {way && map && (
        <Suspense fallback={null}>
          <GoHereWayMap map={map} way={way} onMarked={setMarkedWay} />
        </Suspense>
      )}
    </>
  );
}

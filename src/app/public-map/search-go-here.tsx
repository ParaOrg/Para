import type { MapLibreMap } from 'maplibre-gl';
import { Suspense, useState } from 'react';

import type { GoHerePage } from '@/features/routes/cards/go-here-body';
import { GoHereTrip } from '@/features/routes/cards/go-here-lazy';
import { GoHereSheet, type GoHereStart } from '@/features/routes/cards/go-here-sheet';
import type { GoHereWay } from '@/features/routes/cards/go-here-steps';
import type { GoHereTripProps } from '@/features/routes/cards/go-here-trip';
import { resultKey } from '@/features/routes/search/commuter-groups';
import { planEndOf } from '@/features/routes/search/plan-end';
import type { StartSources } from '@/features/routes/search/use-start-search';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { GoHereWayMap } from './lazy-parts';
import type { PickedPlace, SearchPick } from './use-search-pick';
import { useStreetWalksOf } from './use-street-walks-of';

/** "Go here" on the place's card, as the page has it. */
export interface SearchGoHere {
  /** It is pressed; undefined where it cannot be answered: no routes yet. */
  onOpen: (() => void) | undefined;
  /** Where it starts from (useGoHereStart). */
  start: GoHereStart;
  page: GoHerePage;
  /** How the page has a way's trip: its sheet, and its ways out. */
  trip: Omit<GoHereTripProps, 'way' | 'streetWalks' | 'stops' | 'loadLine' | 'isDiscounted'>;
}

interface SearchGoHereCardsProps {
  map: MapLibreMap | null;
  /** The place whose card is open. */
  place: PickedPlace;
  searchPick: Pick<SearchPick, 'isGoHereOpen' | 'closeGoHere' | 'way'>;
  goHere: SearchGoHere;
  /** What a start is searched in: what the page's search has read (usePagePlaceSearch). */
  startSources: StartSources;
  height: SheetHeight;
  /** A way's marks are on the map. */
  onMarked: (way: GoHereWay) => void;
}

/**
 * "Go here" over a place's card (SearchPlaceCard): the list in the card's stead, a way's trip over
 * the list, which is kept hidden behind it, and that trip's marks on the map.
 */
export function SearchGoHereCards({
  map,
  place,
  searchPick: { isGoHereOpen, closeGoHere, way },
  goHere: { start, page, trip },
  startSources,
  height,
  onMarked,
}: SearchGoHereCardsProps) {
  const [aloudAt, setAloudAt] = useState<HTMLElement | null>(null);
  const { streetWalks, onStreetWalk } = useStreetWalksOf(way);
  const { index, hotspotsAlong, loadLine, isDiscounted } = page;
  return (
    <>
      {/* What Go here says aloud, there with the card so it is there before Go here is. */}
      <p ref={setAloudAt} role="status" data-testid="go-here-aloud" className="sr-only" />
      {isGoHereOpen && (
        <GoHereSheet
          key={resultKey(place.row)}
          place={planEndOf(place.row)}
          start={start}
          startSources={startSources}
          page={page}
          aloudAt={aloudAt}
          isHidden={way !== null}
          onClose={closeGoHere}
          height={height}
        />
      )}
      {way && (
        <Suspense fallback={null}>
          <GoHereTrip
            way={way}
            streetWalks={streetWalks}
            stops={{ hotspots: index.hotspots, hotspotsAlong }}
            loadLine={loadLine}
            isDiscounted={isDiscounted}
            {...trip}
          />
        </Suspense>
      )}
      {way && map && (
        <Suspense fallback={null}>
          <GoHereWayMap
            map={map}
            way={way}
            onMarked={onMarked}
            streetWalks={streetWalks}
            onStreetWalk={onStreetWalk}
          />
        </Suspense>
      )}
    </>
  );
}

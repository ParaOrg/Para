import type { MapLibreMap } from 'maplibre-gl';
import type { ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';

import type { SearchRowFacts } from '@/features/routes/search/search-row-facts-type';
import type { SpotSource } from '@/features/routes/search/spot-source';
import type { useAreaBoundary } from '@/features/routes/search/use-area-boundary';

import { boundaryWords } from './boundary-words';
import { SearchBoundary } from './search-boundary';
import { SearchMark } from './search-mark';
import { SearchPickedCard, type PickedCardPlace } from './search-picked-card';
import { StudioBarSearch } from './studio-bar-search';
import type { SearchMarkAt } from './use-search-picks';
import type { useStudioPlaceSearch } from './use-studio-place-search';

interface StudioSearchViewProps {
  map: MapLibreMap | null;
  /** The Studio bar's place for the field (StudioTopBar); none, and the field is not drawn. */
  barSlot: HTMLElement | null;
  search: ReturnType<typeof useStudioPlaceSearch>;
  fieldRef: RefObject<HTMLInputElement | null>;
  openerRef: RefObject<HTMLButtonElement | null>;
  area: ReturnType<typeof useAreaBoundary>;
  spots: SpotSource;
  /** The last pick with no card of its own: said on the map while the list is closed. */
  picked: SearchRowFacts | null;
  /** What else stands on the map, for its card to stand clear of. */
  place: PickedCardPlace;
  mark: SearchMarkAt | null;
  /** Focus came into the search: the stores start reading, often ready by the first letter. */
  onFocus: () => void;
  /** What is found to take down or put back, under the results: signed in, on the workshop. */
  subjects: ReactNode;
}

/**
 * What StudioSearch draws: in the Studio bar, the field and its list (StudioBarSearch); on the map,
 * while the list is closed, the card for the last pick, its pin, and an area's outline with "Hide
 * boundary".
 */
export function StudioSearchView({
  map,
  barSlot,
  search,
  fieldRef,
  openerRef,
  area,
  spots,
  picked,
  place,
  mark,
  onFocus,
  subjects,
}: StudioSearchViewProps) {
  const isOpen = search.isTyping || search.isRecent;
  // After a button that goes as it is pressed: the field, or the magnifier it is folded into.
  const thenFocusSearch = (act: () => void) => () => {
    act();
    fieldRef.current?.focus();
    if (document.activeElement !== fieldRef.current) openerRef.current?.focus();
  };
  const hasFailed = area.boundary?.outline === 'failed';

  return (
    <>
      {barSlot &&
        createPortal(
          <StudioBarSearch
            search={search}
            fieldRef={fieldRef}
            openerRef={openerRef}
            areas={area.areas}
            spots={spots}
            onFocus={onFocus}
            subjects={subjects}
          />,
          barSlot,
        )}
      {!isOpen && picked && (
        <SearchPickedCard
          facts={picked}
          place={place}
          problem={
            hasFailed
              ? {
                  text: boundaryWords(area.boundary),
                  onRetry: thenFocusSearch(area.control.onRetry),
                }
              : undefined
          }
          onClose={thenFocusSearch(search.handleDismiss)}
        />
      )}
      <SearchBoundary
        map={map}
        boundary={area.boundary}
        isUnderCard={!isOpen && picked !== null && place !== 'workshop'}
        announcement={area.control.announcement}
        onHide={thenFocusSearch(area.control.onHide)}
      />
      {map && mark && picked && (
        <SearchMark key={mark.id} map={map} at={mark.at} label={picked.label} />
      )}
    </>
  );
}

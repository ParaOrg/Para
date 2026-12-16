import type { MapLibreMap } from 'maplibre-gl';
import type { RefObject } from 'react';
import { createPortal } from 'react-dom';

import type { SpotSource } from '@/features/routes/search/spot-source';

import { AreaBoundary } from './area-boundary';
import { SearchMark } from './search-mark';
import { SearchPickedCard } from './search-picked-card';
import type { SearchRowFacts } from './search-row-facts';
import { StudioBarSearch } from './studio-bar-search';
import type { useAreaBoundary } from './use-area-boundary';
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
  mark: SearchMarkAt | null;
  /** Focus came into the search: the stores start reading, often ready by the first letter. */
  onFocus: () => void;
  /** Given signed in on the workshop: the routes and places to take down are listed. */
  onSubjectChanged?: () => void;
}

/**
 * What StudioSearch draws: in the Studio bar, the field and its list (StudioBarSearch); on the map,
 * the search's dot, and in the map's top-left corner, 16 right of the panels there (the route list,
 * a hotspot's card, the Contributors panel: 16 in, 384 wide), the card for the last pick and a
 * city's "Hide boundary", where they stood under the field when it floated on the map.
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
  mark,
  onFocus,
  onSubjectChanged,
}: StudioSearchViewProps) {
  const isOpen = search.isTyping || search.isRecent;
  // After a button there that goes as it is pressed: the field, or the magnifier it is folded into.
  const focusSearch = () => {
    fieldRef.current?.focus();
    if (document.activeElement !== fieldRef.current) openerRef.current?.focus();
  };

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
            onSubjectChanged={onSubjectChanged}
          />,
          barSlot,
        )}
      {/* Under the route list's controls (MapControlsDock's z-[5]). */}
      <div className="absolute top-4 left-104 z-[4] hidden w-96 flex-col items-start gap-2 @float:flex">
        {!isOpen && picked && <SearchPickedCard facts={picked} />}
        <AreaBoundary map={map} {...area.control} onReturnFocus={focusSearch} />
      </div>
      {map && mark && <SearchMark key={mark.id} map={map} at={mark.at} />}
    </>
  );
}

import type { MapLibreMap } from 'maplibre-gl';
import type { RefObject } from 'react';
import { createPortal } from 'react-dom';

import { AreaBoundary } from '@/features/routes/search/area-boundary';
import type { SearchRowFacts } from '@/features/routes/search/search-row-facts-type';
import type { SpotSource } from '@/features/routes/search/spot-source';
import type { useAreaBoundary } from '@/features/routes/search/use-area-boundary';

import { SearchMark } from './search-mark';
import { SearchPickedCard } from './search-picked-card';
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
  mark: SearchMarkAt | null;
  /** Focus came into the search: the stores start reading, often ready by the first letter. */
  onFocus: () => void;
  /** Given signed in on the workshop: the routes and places to take down are listed. */
  onSubjectChanged?: () => void;
}

/**
 * What StudioSearch draws: in the Studio bar, the field and its list (StudioBarSearch); on the map,
 * the search's dot, a city's "Hide boundary" and, on a wide map, the card for the last pick. There
 * they stay in sight while the list is closed. From @float they stand at the map's top, 16 right
 * of the panels at its left (the route list, a hotspot's card, the Contributors panel: 16 in, 384
 * wide); on a narrower map at its top right, where nothing else stands, the top left being the
 * route list's controls' (MapControlsDock) and the drawing hints'. Hung from the field in the bar,
 * they would cover one.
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
      {/* Presses through its empty part reach the map; clear of the map tools; under the route list's controls' z-[5]. */}
      <div
        data-testid="search-corner"
        className="pointer-events-none absolute top-4 right-19 z-[4] flex w-96 max-w-[calc(100%-5.75rem)] flex-col items-end gap-2 *:pointer-events-auto @float:right-auto @float:left-104 @float:items-start"
      >
        {!isOpen && picked && (
          <div className="hidden w-full @float:block">
            <SearchPickedCard facts={picked} />
          </div>
        )}
        <AreaBoundary map={map} {...area.control} onReturnFocus={focusSearch} />
      </div>
      {map && mark && <SearchMark key={mark.id} map={map} at={mark.at} />}
    </>
  );
}

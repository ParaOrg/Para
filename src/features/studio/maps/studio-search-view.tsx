import type { MapLibreMap } from 'maplibre-gl';
import type { RefObject } from 'react';

import type { SpotSource } from '@/features/routes/search/spot-source';

import { AreaBoundary } from './area-boundary';
import { SearchMark } from './search-mark';
import { SearchPickedCard } from './search-picked-card';
import type { SearchRowFacts } from './search-row-facts';
import { StudioSearchField } from './studio-search-field';
import { StudioSearchPanel } from './studio-search-panel';
import { optionId } from './studio-search-results';
import { SubjectStatusList } from './subject-status-list';
import type { useAreaBoundary } from './use-area-boundary';
import type { SearchMarkAt } from './use-search-picks';
import type { useStudioPlaceSearch } from './use-studio-place-search';

interface StudioSearchViewProps {
  map: MapLibreMap | null;
  search: ReturnType<typeof useStudioPlaceSearch>;
  fieldRef: RefObject<HTMLInputElement | null>;
  area: ReturnType<typeof useAreaBoundary>;
  spots: SpotSource;
  /** The last pick with no card of its own: said under the field while the list is closed. */
  picked: SearchRowFacts | null;
  mark: SearchMarkAt | null;
  /** Focus came into the search: the stores start reading, often ready by the first letter. */
  onFocus: () => void;
  /** Given signed in on the workshop: the routes and places to take down are listed. */
  onSubjectChanged?: () => void;
}

/**
 * What StudioSearch draws (Studio search proposal, 5114:2707): the field, and under it the list
 * while it is open, else the card for the last pick; a city's "Hide boundary"; signed in on the
 * workshop, the routes and places to take down; and the search's dot on the map.
 */
export function StudioSearchView({
  map,
  search,
  fieldRef,
  area,
  spots,
  picked,
  mark,
  onFocus,
  onSubjectChanged,
}: StudioSearchViewProps) {
  const isOpen = search.isTyping || search.isRecent;
  const hasList = search.isTyping ? search.groups.length > 0 : isOpen && search.recents.length > 0;

  return (
    <>
      <div
        data-testid="studio-search"
        onFocus={() => {
          onFocus();
          search.handleFocus();
        }}
        onBlur={search.handleBlur}
        // 16 right of the panels at the map's left (16 in, 384 wide): the route list, a hotspot's
        // card, the Contributors panel. Under the route list's controls (MapControlsDock's z-[5]).
        className="absolute top-4 left-104 z-[4] hidden w-96 @float:block"
      >
        <div role="search" className="flex flex-col items-start gap-2">
          <StudioSearchField
            ref={fieldRef}
            value={search.query}
            onChange={(event) => search.handleQueryChange(event.target.value)}
            onClear={() => {
              search.handleClear();
              // The ✕ goes once the field is empty: focus must not go with it.
              fieldRef.current?.focus();
            }}
            onKeyDown={search.handleKeyDown}
            onClick={search.handleFieldClick}
            role="combobox"
            aria-expanded={hasList}
            aria-controls={hasList ? search.listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={
              search.activeIndex >= 0 ? optionId(search.listId, search.activeIndex) : undefined
            }
            autoComplete="off"
            enterKeyHint="search"
            spellCheck={false}
          />
          {isOpen && (
            <StudioSearchPanel
              listId={search.listId}
              query={search.query}
              scope={search.scope}
              isTyping={search.isTyping}
              groups={search.groups}
              recents={search.recents}
              activeIndex={search.activeIndex}
              isEmpty={search.isEmpty}
              areas={area.areas}
              spots={spots}
              landmarks={search.landmarks.state}
              onRetryLandmarks={search.landmarks.retry}
              onScopeChange={search.handleScopeChange}
              onViewAll={(kind) => kind !== 'go-to' && search.handleScopeChange(kind)}
              onPickRow={search.pickRow}
              onPickRecent={search.pickRecent}
              onForgetRecent={search.forget}
              onClearRecents={() => {
                search.clearRecents();
                fieldRef.current?.focus();
              }}
            />
          )}
          {!isOpen && picked && <SearchPickedCard facts={picked} />}
          <AreaBoundary map={map} {...area.control} />
          {search.isTyping && onSubjectChanged && (
            <div className="w-full">
              <SubjectStatusList query={search.query} onChanged={onSubjectChanged} />
            </div>
          )}
          {/* Mounted for as long as the search is, so a screen reader hears its text change. */}
          <p role="status" className="sr-only">
            {search.announcement}
          </p>
        </div>
      </div>
      {map && mark && <SearchMark key={mark.id} map={map} at={mark.at} />}
    </>
  );
}

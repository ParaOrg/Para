import { Suspense, type ComponentProps } from 'react';

import { isPlaceSearchShown } from '@/shared/config/env';

import { SearchResultsPart } from './lazy-parts';
import { SearchPanel } from './search-panel';
import { searchPanelTop } from './sheet-top-under-search';

interface CommuterSearchProps extends Omit<
  ComponentProps<typeof SearchResultsPart>,
  'isUnderUpdate'
> {
  /** The notices the wide map's panel steps down under (Notices). */
  notices: { isUnderUpdate: boolean; isUnderOfflinePill: boolean };
}

/**
 * The public map's search, as the page wires it: on a wide
 * map the field in its panel (SearchPanel); on a phone it is in the first card's head (IdleSheet),
 * and nothing is drawn here but the search itself. The search (SearchResultsPart) is fetched on the
 * field's first focus, then kept. Nothing at all where place search is off (VITE_PLACE_SEARCH).
 */
export function CommuterSearch({ notices, search, ...part }: CommuterSearchProps) {
  if (!isPlaceSearchShown) return null;
  return (
    <>
      {search.isFloating && (
        <SearchPanel
          search={search}
          topClass={searchPanelTop(notices.isUnderUpdate, notices.isUnderOfflinePill)}
        />
      )}
      {search.isAsked && (
        <Suspense fallback={null}>
          <SearchResultsPart {...part} search={search} isUnderUpdate={notices.isUnderUpdate} />
        </Suspense>
      )}
    </>
  );
}

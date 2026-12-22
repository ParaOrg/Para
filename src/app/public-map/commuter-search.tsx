import { Suspense, type ComponentProps } from 'react';

import { isPlaceSearchShown } from '@/shared/config/env';
import type { LngLat } from '@/shared/utils/geo';

import { SearchResultsPart } from './lazy-parts';
import { SearchPanel } from './search-panel';
import { searchPanelTop } from './sheet-top-under-search';

interface CommuterSearchProps extends Omit<
  ComponentProps<typeof SearchResultsPart>,
  'isUnderUpdate' | 'whereNow' | 'whereFix'
> {
  /** Where the commuter is: read now, and the first fix since location came on (useCommuterWhere). */
  where: { now: () => LngLat | null; fix: LngLat | null };
  /** The notices the wide map's panel steps down under (Notices). */
  notices: { isUnderUpdate: boolean; isUnderOfflinePill: boolean };
}

/**
 * The public map's search, as the page wires it: on a wide
 * map the field in its panel (SearchPanel); on a phone it is in the first card's head (IdleSheet),
 * and nothing is drawn here but the search itself. The search (SearchResultsPart) is fetched on the
 * field's first focus, then kept. Nothing at all where place search is off (VITE_PLACE_SEARCH).
 */
export function CommuterSearch({ notices, search, where, ...part }: CommuterSearchProps) {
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
          <SearchResultsPart
            {...part}
            search={search}
            whereNow={where.now}
            whereFix={where.fix}
            isUnderUpdate={notices.isUnderUpdate}
          />
        </Suspense>
      )}
    </>
  );
}

import { useMemo } from 'react';

import type { Spot, SpotSource } from '@/features/routes/search/spot-source';
import { StreetCredit } from '@/features/routes/search/street-credit';
import { isStreetSpot } from '@/features/routes/search/street-search';
import type { StreetSearch } from '@/features/routes/search/use-streets';

import { searchWithStreets, spotsStatus } from './street-spots';

/**
 * The studio's spots with the streets among them: asked for, read again and searched together,
 * each with its own credit. The search stays the same function while both parts' do (place
 * search's rows memo keys on it).
 */
export function useWithStreets(stores: SpotSource, streets: StreetSearch) {
  const search = useMemo(
    () => searchWithStreets(stores.search, streets.search),
    [stores.search, streets.search],
  );
  const { attribution } = streets;
  const spots: SpotSource = {
    ...stores,
    ...spotsStatus(stores.status, streets.status),
    ask: () => {
      stores.ask();
      streets.ask();
    },
    retry: () => {
      stores.retry();
      streets.retry();
    },
    search,
    credit: (listed: readonly Spot[]) => (
      <>
        {stores.credit(listed.filter((spot) => !isStreetSpot(spot)))}
        {attribution && listed.some(isStreetSpot) && <StreetCredit attribution={attribution} />}
      </>
    ),
  };
  return {
    spots,
    /** The line under the results for this query: a street file it needs failing, not another's. */
    statusFor: (query: string) => spotsStatus(stores.status, streets.statusFor(query)),
  };
}

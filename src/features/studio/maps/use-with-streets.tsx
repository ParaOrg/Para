import { useMemo } from 'react';

import type { Spot, SpotSource } from '@/features/routes/search/spot-source';

import { isStreetSpot } from './street-search';
import { searchWithStreets, spotsStatus } from './street-spots';
import type { StreetSearch } from './use-streets';

/** The OpenStreetMap credit while a street is listed, in the stores' credit line's look. */
interface StreetCreditProps {
  /** "© OpenStreetMap contributors", from the street index. */
  attribution: string;
}

function StreetCredit({ attribution }: StreetCreditProps) {
  return (
    <p className="px-4 pt-1 pb-2 text-xs text-content-tertiary">
      Streets{' '}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="underline"
      >
        {attribution}
      </a>
    </p>
  );
}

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

import type { Spot, SpotSource } from './spot-source';
import { StreetCredit } from './street-credit';
import type { StreetLoaders } from './street-files';
import { useStreets } from './use-streets';

/**
 * OpenStreetMap's named streets as place search's spots on their own: the public map's, where the
 * studio lists them among its stores (useWithStreets). Read as the studio reads them: the index on
 * the first letter, then each street file as a query first needs it. A file that failed fails
 * only the queries that need it: for those the line under the results offers "Try again", which
 * reads it again.
 */
export function useStreetSpots(onPick: (spot: Spot) => void, load?: StreetLoaders): SpotSource {
  const streets = useStreets(load);
  const { attribution } = streets;
  return {
    status: streets.status,
    statusFor: streets.statusFor,
    ask: streets.ask,
    retry: streets.retry,
    search: streets.search,
    name: 'streets',
    credit: (listed) =>
      attribution !== null && listed.length > 0 && <StreetCredit attribution={attribution} />,
    onPick,
  };
}

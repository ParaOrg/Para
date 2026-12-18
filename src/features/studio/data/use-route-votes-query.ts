import { useQuery } from '@tanstack/react-query';

import { routeVoteKeys } from './route-vote-keys';
import { fetchRouteVoteCounts } from './route-votes-read';

/** A route's votes by answer. Only an editor may read them all: ask for them only for one. */
export function useRouteVotesQuery(routeId: string) {
  return useQuery({
    queryKey: routeVoteKeys.counts(routeId),
    queryFn: () => fetchRouteVoteCounts(routeId),
  });
}

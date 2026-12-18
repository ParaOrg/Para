import { useEffect, useState } from 'react';

import type { RouteVotes } from '../model/route-vote-schema';
import { indexToDraw, onIndexUpdate } from '../published/index-to-draw';

type VotesByRoute = Readonly<Record<string, RouteVotes>>;

/**
 * Every route's votes in the published index the public map draws (ADR 0017), read again when a
 * newer index takes its place. Only routes with 5 votes or more are in it. Read in an effect, as
 * the published map's other reads are: the public page carries no TanStack Query.
 */
export function usePublishedVotes(): VotesByRoute {
  const [byRoute, setByRoute] = useState<VotesByRoute>({});
  useEffect(() => {
    let isLive = true;
    const load = () =>
      void indexToDraw().then(
        (index) => isLive && setByRoute(index.routeVotes ?? {}),
        // The page says a failed load itself (its toast); the levels go until a load answers.
        () => isLive && setByRoute({}),
      );
    load();
    const stop = onIndexUpdate(load);
    return () => {
      isLive = false;
      stop();
    };
  }, []);
  return byRoute;
}

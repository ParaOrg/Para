import { useQuery } from '@tanstack/react-query';

import { fetchOldParaRoute } from './fetch-old-para-routes';
import { oldParaRouteKeys } from './old-para-route-keys';

/** One old Para route's file, read when the editor picks a route with a line; null reads nothing. */
export function useOldParaRouteQuery(paraId: string | null) {
  return useQuery({
    queryKey: oldParaRouteKeys.route(paraId ?? ''),
    queryFn: () => fetchOldParaRoute(paraId ?? ''),
    enabled: paraId !== null,
    staleTime: Infinity,
  });
}

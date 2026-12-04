import { useMutation, useQueryClient } from '@tanstack/react-query';

import { osmRouteLinkKeys } from './osm-route-link-keys';
import { linkOsmRoute } from './osm-route-links';

/** Records which OSM relation a saved route was drawn from; every read of the links is then stale. */
export function useLinkOsmRouteMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: linkOsmRoute,
    onSuccess: () => client.invalidateQueries({ queryKey: osmRouteLinkKeys.all }),
  });
}

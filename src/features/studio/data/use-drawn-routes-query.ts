import { useQuery } from '@tanstack/react-query';

import { osmRouteLinkKeys } from './osm-route-link-keys';
import { fetchDrawnRoutes } from './osm-route-links-read';

/** Which Para routes each OSM relation is drawn as, for the OSM routes page. */
export function useDrawnRoutesQuery() {
  return useQuery({ queryKey: osmRouteLinkKeys.drawn(), queryFn: fetchDrawnRoutes });
}

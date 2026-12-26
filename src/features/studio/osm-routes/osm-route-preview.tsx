import type { MapLibreMap } from 'maplibre-gl';

import type { OsmRouteSummary } from './osm-route-schema';
import { useOsmRouteQuery } from './use-osm-route-query';
import { LinePreview } from '../maps/line-preview';

interface OsmRoutePreviewProps {
  map: MapLibreMap;
  summary: OsmRouteSummary;
  /** Only pointed at: the index's own coarse line, with no file read for it. */
  isCoarse?: boolean;
}

/** An OSM route's line on the map before a drawing starts from it: coarse until its file is read. */
export function OsmRoutePreview({ map, summary, isCoarse = false }: OsmRoutePreviewProps) {
  const route = useOsmRouteQuery(isCoarse ? null : summary.id);
  const line = route.data?.line ?? summary.coarse;
  return <LinePreview map={map} line={line} start={line[0] ?? null} end={line.at(-1) ?? null} />;
}

import type { MapLibreMap } from 'maplibre-gl';

import type { OldParaRouteSummary } from './old-para-route-schema';
import { useOldParaRouteQuery } from './use-old-para-route-query';
import { LinePreview } from '../maps/line-preview';

interface OldParaRoutePreviewProps {
  map: MapLibreMap;
  route: OldParaRouteSummary;
  /** Only pointed at: the index's own coarse line, with no file read for it. */
  isCoarse?: boolean;
}

/**
 * An old Para route on the map before a drawing starts from it: its line, coarse until its file is
 * read, or the ends the old app knew of one with no line.
 */
export function OldParaRoutePreview({ map, route, isCoarse = false }: OldParaRoutePreviewProps) {
  const { paraId, coarse, start, end } = route;
  const file = useOldParaRouteQuery(isCoarse || !coarse ? null : paraId);
  const line = file.data?.line ?? coarse;
  return (
    <LinePreview
      map={map}
      line={line}
      start={line ? (line[0] ?? null) : start}
      end={line ? (line.at(-1) ?? null) : end}
    />
  );
}

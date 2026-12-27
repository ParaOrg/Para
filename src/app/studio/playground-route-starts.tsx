import type { MapLibreMap } from 'maplibre-gl';

import {
  DrawnFrom,
  LINE_SOURCE_HINT,
  OldParaRouteStartTools,
  OsmRouteStartTools,
  type RouteStarts,
  type useDrawing,
  type useSaveFlow,
} from '@/features/studio';

interface PlaygroundRouteStartsProps {
  map: MapLibreMap | null;
  draw: ReturnType<typeof useDrawing>;
  /** The start pickers, shared with "+ Add route" (useRouteStarts). */
  starts: RouteStarts;
  /** The drawing has its panel, which says where the line came from. */
  hasPanel: boolean;
  setNotice: ReturnType<typeof useSaveFlow>['setNotice'];
}

/** The pickers a route starts from, an OSM route's and an old Para one's, and what the line came from. */
export function PlaygroundRouteStarts({
  map,
  draw,
  starts,
  hasPanel,
  setNotice,
}: PlaygroundRouteStartsProps) {
  const { drawing: isDrawing } = draw;
  return (
    <>
      <OsmRouteStartTools
        map={map}
        osmStart={starts.osm}
        isDrawing={isDrawing}
        setNotice={setNotice}
      />
      <OldParaRouteStartTools map={map} oldParaStart={starts.oldPara} isDrawing={isDrawing} />
      {/* The drawing's panel says it; signed out there is none. */}
      {isDrawing && !hasPanel && starts.isFromRoute && (
        <div className={LINE_SOURCE_HINT}>
          <DrawnFrom starts={starts} draw={draw} />
        </div>
      )}
    </>
  );
}

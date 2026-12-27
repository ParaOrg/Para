import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';

import type { LngLat, Segment } from '@/shared/utils/geo';

import { borrowFeatures } from './borrow-features';
import { BORROW_SRC } from './borrow-layers';
import { areaFeatures, lineFeatures, pointFeatures, uTurnFeatures } from './draw-features';
import { AREA_SRC, LINE_SRC, UTURN_SRC, isGeoJSON } from './draw-layers';
import { POINT_SRC } from './draw-point-layers';
import type { AreaTarget, PendingOut, Picking } from './drawing-types';
import { handleFeatures, handlePoints } from './handle-features';
import { drawHandles } from './held-handle';
import { useDrawColours } from './use-draw-colours';
import type { UTurn } from './uturns';

interface DrawRenderingState {
  segments: Segment[];
  controlPoints: LngLat[];
  area: AreaTarget | null;
  uTurns: UTurn[];
  picking: Picking | null;
  /** The points selected, each lit. */
  selected: readonly number[];
  /** The point the mouse selected, whose handles show beside the last two's; none in Snap. */
  handlesAt: number | null;
  isFreehand: boolean;
  isStandIn: (s: Segment) => boolean;
  /** The handle the last point, placed smooth, sends the stretch still to come. */
  pendingOut: RefObject<PendingOut | null>;
}

/**
 * The drawing on the map: its segments (routed and freehand), points, a
 * hotspot's fill and closing edge, the U-turns ringed, the line being picked
 * for Extend, the selected points lit, and the handles of the
 * last two points and the one the mouse selected, in Draw. What each source holds is draw-features.ts'.
 */
export function useDrawRendering(
  map: MapLibreMap | null,
  {
    segments,
    controlPoints,
    area,
    uTurns,
    picking,
    selected,
    handlesAt,
    isFreehand,
    isStandIn,
    pendingOut,
  }: DrawRenderingState,
): void {
  useDrawColours(map, area !== null);

  useEffect(() => {
    if (!map) return;
    const lineSrc = map.getSource(LINE_SRC);
    const pointSrc = map.getSource(POINT_SRC);
    if (!isGeoJSON(lineSrc) || !isGeoJSON(pointSrc)) return;
    lineSrc.setData(lineFeatures(segments, controlPoints, area, isStandIn));
    pointSrc.setData(pointFeatures(controlPoints, selected));
    const areaSrc = map.getSource(AREA_SRC);
    if (isGeoJSON(areaSrc)) areaSrc.setData(areaFeatures(controlPoints, area));
    const uturnSrc = map.getSource(UTURN_SRC);
    if (isGeoJSON(uturnSrc)) uturnSrc.setData(uTurnFeatures(uTurns, controlPoints));
    // In Snap nothing shows handles: only Draw's stretches bend.
    const shown = isFreehand ? handlePoints(handlesAt, controlPoints.length) : [];
    drawHandles(map, handleFeatures(segments, controlPoints, area, shown, pendingOut.current));
  }, [
    map,
    segments,
    controlPoints,
    area,
    uTurns,
    selected,
    handlesAt,
    isFreehand,
    isStandIn,
    pendingOut,
  ]);

  useEffect(() => {
    if (!map) return;
    const src = map.getSource(BORROW_SRC);
    if (!isGeoJSON(src)) return;
    src.setData(borrowFeatures(picking));
  }, [map, picking]);
}

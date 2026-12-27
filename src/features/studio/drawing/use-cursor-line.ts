import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';

import { featuresUnder } from '@/features/routes/map/hover-query';
import { useLayerReady } from '@/features/routes/map/layers';
import type { LngLat, Segment } from '@/shared/utils/geo';

import { cursorLength } from './cursor-length';
import { penStretch } from './curves';
import { EMPTY, HIT_LAYER, ROUTE_COLOUR, isGeoJSON } from './draw-layers';
import { POINT_LAYER } from './draw-point-layers';
import type { AreaTarget, PendingOut, Picking } from './drawing-types';
import { HANDLE_ARM_WIDTH, HANDLE_DOT_LAYER } from './handle-layers';
import { hoverSource } from './hover-source';
import { closeTargetOf, isNearClose } from './use-connect-hint';
import { previewFrom } from './use-snap-preview';

/**
 * Draw's line to the cursor, as a pen tool draws it: from the last point to
 * the pointer, the stretch a click there would add, so straight from a
 * corner and bent along a smooth point's handle. Solid and thin, in the
 * line's colour. By the closing point it runs to that point, where a click
 * closes the line. Before a borrowed end it runs from the point a click goes
 * in after.
 *
 * None in Snap (its preview is use-snap-preview.ts), in Move, for a hotspot, while a
 * line is picked for Extend, or before anything is drawn; none with a button
 * held (the pen shows its own stretch, draw-pen.ts) or over the line, a
 * point or a handle, where a click adds no stretch; and none on a touch
 * screen, which has no hovering cursor.
 */

const SRC = 'draw-cursor';
const CURSOR_LAYER = 'draw-cursor-line';

/** What the line reads as the cursor moves: the drawing's own refs. */
export interface CursorLineRefs {
  points: RefObject<LngLat[]>;
  segments: RefObject<Segment[]>;
  freehand: RefObject<boolean>;
  moving: RefObject<boolean>;
  area: RefObject<AreaTarget | null>;
  picking: RefObject<Picking | null>;
  join: RefObject<LngLat | null>;
  pendingOut: RefObject<PendingOut | null>;
}

/** Whether the line ends in a stretch borrowed from another, which clicks go in before. */
function hasJoinedEnd({ points, join }: Pick<CursorLineRefs, 'points' | 'join'>): boolean {
  return !!join.current && points.current.includes(join.current);
}

/**
 * The line to `to`: the stretch a click there would add; before a borrowed
 * end, straight from the point a click goes in after. Null when Draw would
 * add nothing.
 */
export function cursorLine(refs: CursorLineRefs, to: LngLat): LngLat[] | null {
  if (!refs.freehand.current || refs.moving.current || refs.area.current || refs.picking.current)
    return null;
  const points = refs.points.current;
  if (hasJoinedEnd(refs)) {
    const from = previewFrom(points, refs.join.current, true);
    return from ? [from, to] : null;
  }
  const stretch = penStretch(
    points,
    refs.segments.current,
    false,
    refs.pendingOut.current,
    to,
    null,
  );
  return stretch?.coordinates ?? null;
}

/**
 * The line. `controlPoints` and `isLineOffered` (Draw, not Move) are the
 * drawing's state: a change to either (an undo, S for Snap, V for Move)
 * takes the line away until the cursor next moves.
 */
export function useCursorLine(
  map: MapLibreMap | null,
  isDrawing: boolean,
  controlPoints: readonly LngLat[],
  isLineOffered: boolean,
  refs: CursorLineRefs,
): void {
  const isPointReady = useLayerReady(map, POINT_LAYER);

  useEffect(() => {
    if (!map || !isPointReady || map.getSource(SRC)) return;
    map.addSource(SRC, { type: 'geojson', data: EMPTY });
    // Over the line, under the points: a point stays on top of the line leaving it.
    map.addLayer(
      {
        id: CURSOR_LAYER,
        type: 'line',
        source: SRC,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ROUTE_COLOUR, 'line-width': HANDLE_ARM_WIDTH },
      },
      POINT_LAYER,
    );
  }, [map, isPointReady]);

  useEffect(() => {
    const src = map?.getSource(SRC);
    if (!map || !isDrawing || !isPointReady || !isGeoJSON(src)) return;

    const { show, clear: clearLine } = hoverSource(src);
    const length = cursorLength(map, refs.segments.current);
    const clear = () => {
      clearLine();
      length.clear();
    };
    const handleMove = (e: MapMouseEvent) => {
      if (e.originalEvent.buttons !== 0) return clear();
      const over = featuresUnder(map, e, [POINT_LAYER, HIT_LAYER, HANDLE_DOT_LAYER]);
      const closeAt = closeTargetOf(map);
      const isClosing = !!closeAt && isNearClose(map, e.point, closeAt);
      if (over.length > 0 && !isClosing) return clear();
      const to: LngLat = closeAt && isClosing ? closeAt : [e.lngLat.lng, e.lngLat.lat];
      const line = cursorLine(refs, to);
      if (!line) return clear();
      show({ type: 'LineString', coordinates: line });
      // Before a borrowed end a click goes into the line, whose length it does not only add to.
      if (!hasJoinedEnd(refs)) length.show(isClosing ? map.project(to) : e.point, line);
    };

    map.on('mousemove', handleMove);
    map.on('mousedown', clear);
    map.on('mouseout', clear);
    return () => {
      map.off('mousemove', handleMove);
      map.off('mousedown', clear);
      map.off('mouseout', clear);
      clear();
      length.remove();
    };
  }, [map, isDrawing, isPointReady, controlPoints, isLineOffered, refs]);
}

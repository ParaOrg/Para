import type { MapLayerMouseEvent, MapMouseEvent } from 'maplibre-gl';

import type { LngLat, Segment } from '@/shared/utils/geo';

import { bendThrough, grabAt } from './curve-handles';
import { CLICK_AFTER_MS, DRAG_PX, grab, letGo, restCursor, type DrawContext } from './draw-context';
import { CLOSING, HIT_LAYER } from './draw-layers';
import { POINT_LAYER } from './draw-point-layers';
import { drawnGap } from './drawn-index';
import { HANDLE_DOT_LAYER } from './handle-layers';
import { isKeyedPress } from './selection';
import { closeTargetOf, isNearClose } from './use-connect-hint';

/**
 * A Draw stretch bent by its line: a press on it and a drag pulls the curve
 * through the pointer, its two points staying put (bendThrough). A press let
 * go without a drag is a click, and inserts a point there (draw-clicks.ts);
 * shift straightens. A routed stretch is not held, nor any with Space held: a
 * drag there pans. A mouse's: a finger has the point bar.
 */

export function lineBendHandlers(ctx: DrawContext) {
  const { map, canvas, refs } = ctx;
  const { reshape, record } = ctx.actions;
  /** The stretch held: which, as it was, where along it, where the press was, whether it moved. */
  let held: {
    index: number;
    grabbed: Segment;
    t: number;
    from: LngLat;
    x: number;
    y: number;
    isDragging: boolean;
    /** The stretch as this drag last wrote it. */
    last: Segment;
  } | null = null;

  const onMove = (e: MapMouseEvent) => {
    if (!held) return;
    if (!held.isDragging && Math.hypot(e.point.x - held.x, e.point.y - held.y) < DRAG_PX) return;
    // The drawing changed under the drag (a router's answer, an undo): let go.
    if (refs.segments.current[held.index] !== held.last) {
      onUp();
      return;
    }
    // Its first move: the stretch as it was is what the bend's Undo puts back.
    if (!held.isDragging) record();
    held.isDragging = true;
    const by: LngLat = [e.lngLat.lng - held.from[0], e.lngLat.lat - held.from[1]];
    const next = [...refs.segments.current];
    const bent = bendThrough(held.grabbed, held.t, by);
    next[held.index] = bent;
    held.last = bent;
    reshape(next);
  };

  const onUp = () => {
    map.off('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    letGo(ctx);
    if (held?.isDragging) {
      canvas.style.cursor = restCursor(ctx);
      ctx.echo.until = performance.now() + CLICK_AFTER_MS;
    }
    held = null;
  };

  const onLineDown = (e: MapLayerMouseEvent) => {
    const { button, shiftKey } = e.originalEvent;
    if (button !== 0 || shiftKey || isKeyedPress(e.originalEvent) || ctx.pan.isSpaceHeld) return;
    if (refs.area.current) return;
    const index = drawnGap(ctx, e.point, e.features?.[0]);
    if (index === null || index === CLOSING) return;
    const segment = refs.segments.current[index];
    if (segment?.snap !== 'freehand') return;
    // A point or a handle over the line is held by its own drag.
    const over = map.queryRenderedFeatures(e.point, { layers: [POINT_LAYER, HANDLE_DOT_LAYER] });
    if (over.length > 0) return;
    // By the closing point a click closes the line (draw-clicks.ts), and a drag pans.
    const closeAt = closeTargetOf(map);
    if (closeAt && isNearClose(map, e.point, closeAt)) return;
    const from: LngLat = [e.lngLat.lng, e.lngLat.lat];
    held = {
      index,
      grabbed: segment,
      t: grabAt(segment, from),
      from,
      x: e.point.x,
      y: e.point.y,
      isDragging: false,
      last: segment,
    };
    grab(ctx);
    map.on('mousemove', onMove);
    // Let go over the toolbar, the drag still ends.
    document.addEventListener('mouseup', onUp);
  };

  /** Everything a bend listens to, on; and the function that turns it all off. */
  const attach = () => {
    map.on('mousedown', HIT_LAYER, onLineDown);
    return () => {
      map.off('mousedown', HIT_LAYER, onLineDown);
      map.off('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      held = null;
    };
  };

  return { attach };
}

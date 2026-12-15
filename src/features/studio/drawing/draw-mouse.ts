import type { MapMouseEvent } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import {
  DRAG_PX,
  grab,
  letGo,
  restCursor,
  type DrawContext,
  type IndexedFeature,
} from './draw-context';
import { gapsAround, isPastDrag, modesAround, rubberBand } from './draw-gestures';
import { drawnPoint } from './drawn-index';
import { isKeyedPress } from './selection';
import { droppedAt } from './tap-point';

/**
 * The drawing's mouse drag and cursors: a drag moves a point, its two
 * stretches rubber-banding, then re-routing on release; a point dropped in a
 * small hotspot's box, with a snapped stretch beside it (a line's only point:
 * in Snap), goes to its centre (tap-point.ts). The cursor is a hand over a
 * point, a copy over the line, a crosshair elsewhere. `dragTo` and
 * `settleDrag` are a finger's drag too (touchHandlers).
 */
export function mouseHandlers(ctx: DrawContext) {
  const { map, canvas, refs, drag } = ctx;
  const { resolveGaps, writePoints, writeSegments, markStandIn, showHandlesAt } = ctx.actions;
  const { snapshot, record } = ctx.actions;

  /** Point `i` goes to `point`; its two stretches rubber-band until they re-route. */
  const moveTo = (i: number, point: LngLat) => {
    const moved = rubberBand(
      refs.points.current,
      refs.segments.current,
      i,
      point,
      drag.modes,
      refs.join.current,
    );
    refs.join.current = moved.join;
    writePoints(moved.points);
    for (const s of moved.standIns) markStandIn(s);
    writeSegments(moved.segments);
  };

  /** The point being dragged follows the pointer exactly; its two stretches rubber-band. */
  const dragTo = (point: LngLat) => {
    const i = drag.idx;
    if (i === null) return;
    // Its first move: the drawing as it was is what the drag's Undo puts back, once it settles.
    if (!drag.moved) drag.before = snapshot();
    drag.moved = true;
    moveTo(i, point);
  };

  /** Where the mouse pressed the point being dragged, on the map. */
  let pressedAt = { x: 0, y: 0 };

  // A wobble under DRAG_PX is a click, which selects the point (map-click.ts), and moves nothing.
  const onDragMove = (e: MapMouseEvent) => {
    if (!drag.moved && !isPastDrag(pressedAt, e.point, DRAG_PX)) return;
    // Shift's press showed none (onPointDown): dragged, the point's handles show.
    if (!drag.moved) showHandlesAt(drag.idx);
    dragTo([e.lngLat.lng, e.lngLat.lat]);
  };

  /** A drag let go, by mouse or finger: point `i` has moved, or not. */
  const settleDrag = (i: number | null) => {
    // A press and release that never moved is not an edit: both segments are
    // still right, so the router is not asked again.
    if (i === null || !drag.moved) return;
    if (drag.before) record(drag.before);
    drag.before = null;
    // Dropped inside a hintuan's or a terminal's box, with a snapped stretch
    // beside it, the point goes to its centre, as a Snap tap there would
    // (tap-point.ts), before its stretches route.
    const dropped = refs.points.current[i];
    const centre = dropped ? droppedAt(refs, dropped, drag.modes) : null;
    if (centre) moveTo(i, centre);
    // Only the two segments touching the moved point are stale, and they go
    // to the router together, as one request.
    const gaps = gapsAround(i, refs.points.current.length - 1, drag.modes);
    if (gaps) void resolveGaps(gaps.from, gaps.modes);
  };

  const onDragEnd = () => {
    const i = drag.idx;
    drag.idx = null;
    map.off('mousemove', onDragMove);
    map.off('mouseup', onDragEnd);
    document.removeEventListener('mouseup', onDragEnd);
    canvas.style.cursor = restCursor(ctx);
    letGo(ctx);
    settleDrag(i);
  };

  const onPointDown = (e: MapMouseEvent & { features?: IndexedFeature[] }) => {
    const idx = drawnPoint(ctx, e.point, e.features?.[0]);
    if (idx === null) return;
    // Left button only. A right-click must reach the contextmenu handler;
    // starting a drag here would swallow it.
    if (e.originalEvent.button !== 0) return;
    // A new press: a drag before it, which no click followed, is not this click's (map-click.ts).
    drag.moved = false;
    // Ctrl/⌘ held, a press selects or draws a box, or is a Mac's right-click: never a drag.
    if (isKeyedPress(e.originalEvent)) return;
    e.preventDefault();
    // Pressed, it is the point selected: its handles show, as a pen tool's do. A Shift+click adds
    // it to the selection or takes it out instead (map-click.ts): its handles wait for a drag.
    if (!e.originalEvent.shiftKey) showHandlesAt(idx);
    drag.idx = idx;
    pressedAt = { x: e.point.x, y: e.point.y };
    drag.modes = modesAround(refs.segments.current, idx);
    canvas.style.cursor = 'grabbing';
    grab(ctx);
    map.on('mousemove', onDragMove);
    map.once('mouseup', onDragEnd);
    // MapLibre reports mouseup only over the map. Released over the toolbar,
    // the drag would never end and its stand-ins would stay.
    document.addEventListener('mouseup', onDragEnd);
  };

  const enterPoint = () => {
    if (drag.idx === null) canvas.style.cursor = 'grab';
  };
  const enterLine = () => {
    // Over the line a click inserts a point; in Move it only drags the line.
    if (drag.idx === null) canvas.style.cursor = refs.moving.current ? 'default' : 'copy';
  };
  const leave = () => {
    if (drag.idx === null) canvas.style.cursor = restCursor(ctx);
  };

  return { dragTo, settleDrag, onDragMove, onDragEnd, onPointDown, enterPoint, enterLine, leave };
}

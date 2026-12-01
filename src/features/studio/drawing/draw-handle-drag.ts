import type { MapLayerMouseEvent, MapMouseEvent } from 'maplibre-gl';

import { moveHandle, toggleSmooth, type HandleRef } from './curve-handles';
import { CLICK_AFTER_MS, DRAG_PX, grab, letGo, restCursor, type DrawContext } from './draw-context';
import { isPastDrag } from './draw-gestures';
import { HANDLE_SRC, POINT_LAYER, isGeoJSON } from './draw-layers';
import { holdHandle } from './handle-diamond';
import { isKeyedPress } from './selection';

/**
 * A curve shaped after it is drawn, the way a pen tool's editor does: a
 * handle's dot dragged bends its stretch, the handle across its point turning
 * to mirror it, or not while Alt is held; a point double-clicked switches
 * between corner and smooth. Only Draw's stretches bend (curve-handles.ts). A
 * mouse's: a finger has the point bar.
 */

export function handleDragHandlers(ctx: DrawContext) {
  const { map, canvas, refs } = ctx;
  const { reshape, record } = ctx.actions;
  let held: HandleRef | null = null;
  /** Where the press was, and whether the handle has moved: its first move records it for Undo. */
  let pressedAt = { x: 0, y: 0 };
  let hasMoved = false;

  /** The handle `handle` held, its dot a diamond; or none (null). */
  const hold = (handle: HandleRef | null) => {
    const source = map.getSource(HANDLE_SRC);
    if (isGeoJSON(source)) holdHandle(source, handle);
  };

  const onMove = (e: MapMouseEvent) => {
    if (!held) return;
    // A wobble under DRAG_PX is a click, as a point's is (draw-mouse.ts), and moves nothing.
    if (!hasMoved && !isPastDrag(pressedAt, e.point, DRAG_PX)) return;
    const to: [number, number] = [e.lngLat.lng, e.lngLat.lat];
    if (!hasMoved) record();
    hasMoved = true;
    reshape(moveHandle(refs.segments.current, held, to, e.originalEvent.altKey));
  };

  const onUp = () => {
    map.off('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    letGo(ctx);
    canvas.style.cursor = restCursor(ctx);
    if (held) ctx.echo.until = performance.now() + CLICK_AFTER_MS;
    held = null;
    hold(null);
  };

  const onHandleDown = (e: MapLayerMouseEvent) => {
    const props = e.features?.[0]?.properties;
    const seg = props?.seg;
    const end = props?.end;
    if (e.originalEvent.button !== 0 || isKeyedPress(e.originalEvent)) return;
    if (typeof seg !== 'number' || seg < 0) return;
    if (end !== 0 && end !== 1) return;
    // A handle under its point gives way: the point is drawn over it, and dragged.
    if (map.queryRenderedFeatures(e.point, { layers: [POINT_LAYER] }).length > 0) return;
    e.preventDefault();
    held = { seg, end };
    pressedAt = { x: e.point.x, y: e.point.y };
    hasMoved = false;
    // Held, the dot is a diamond until it is let go, as a pen tool draws it.
    hold(held);
    grab(ctx);
    canvas.style.cursor = 'grabbing';
    map.on('mousemove', onMove);
    // Let go over the toolbar, the drag still ends.
    document.addEventListener('mouseup', onUp);
  };

  const onPointDoubleClick = (e: MapLayerMouseEvent) => {
    const index = e.features?.[0]?.properties?.index;
    if (typeof index !== 'number' || refs.area.current) return;
    e.preventDefault();
    const next = toggleSmooth(refs.segments.current, refs.points.current, index);
    if (next === refs.segments.current) return;
    record();
    reshape(next);
  };

  const enterHandle = () => {
    if (!held && ctx.drag.idx === null) canvas.style.cursor = 'move';
  };
  const leaveHandle = () => {
    if (!held && ctx.drag.idx === null) canvas.style.cursor = restCursor(ctx);
  };

  /** Everything a handle's drag listens to, on; and the function that turns it all off. */
  const attach = (handleLayer: string) => {
    map.on('mousedown', handleLayer, onHandleDown);
    map.on('mouseenter', handleLayer, enterHandle);
    map.on('mouseleave', handleLayer, leaveHandle);
    map.on('dblclick', POINT_LAYER, onPointDoubleClick);
    return () => {
      map.off('mousedown', handleLayer, onHandleDown);
      map.off('mouseenter', handleLayer, enterHandle);
      map.off('mouseleave', handleLayer, leaveHandle);
      map.off('dblclick', POINT_LAYER, onPointDoubleClick);
      map.off('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      if (held) hold(null);
      held = null;
    };
  };

  return { attach };
}

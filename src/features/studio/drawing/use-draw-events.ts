import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { hoverLayer } from '@/features/routes/map/hover-query';

import { clickHandlers } from './draw-clicks';
import { letGo, type DrawActions, type DrawContext, type DrawRefs } from './draw-context';
import { handleDragHandlers } from './draw-handle-drag';
import { HIT_LAYER } from './draw-layers';
import { lineBendHandlers } from './draw-line-bend';
import { mouseHandlers } from './draw-mouse';
import { penHandlers } from './draw-pen';
import { POINT_LAYER } from './draw-point-layers';
import { selectBoxHandlers } from './draw-select-box';
import { touchHandlers } from './draw-touch';
import { HANDLE_DOT_LAYER } from './handle-layers';

/**
 * The drawing's pointer, while drawing: a click on the map adds a point, on
 * the line inserts one, on a point selects it for the point bar (map-click.ts),
 * a right-click deletes a point or asks to follow a saved line (draw-clicks.ts);
 * a mouse drags a point (draw-mouse.ts); a finger does the same through touch
 * events, a tap or a long-press on or beside a point selecting it (draw-touch.ts). In Draw, a
 * mouse's press and drag places a smooth point (draw-pen.ts), and a curve's
 * handle is dragged, or a point double-clicked between corner and smooth
 * (draw-handle-drag.ts), and a Draw stretch bent by its line
 * (draw-line-bend.ts). With Shift or Ctrl/⌘ held, as in Figma, a mouse's click on a point adds
 * it to the selection or takes it out, and its drag draws a box to select by (draw-select-box.ts),
 * Shift's only off a point. The arithmetic they share is draw-gestures.ts.
 *
 * The handlers are bound once per drawing and read the drawing through its
 * refs, which every mutator keeps current. They share one context, `ctx`:
 * a mouse drag and a finger drag are one drag, settled the same way.
 */
export function useDrawEvents(
  map: MapLibreMap | null,
  drawing: boolean,
  refs: DrawRefs,
  // One identity for the drawing's life (use-drawing.ts memoizes it): the handlers must not be
  // bound again mid-drag.
  actions: DrawActions,
): void {
  useEffect(() => {
    if (!map || !drawing) return;
    if (!map.getLayer(POINT_LAYER) || !map.getLayer(HIT_LAYER)) return;

    const canvas = map.getCanvas();
    canvas.style.cursor = refs.moving.current ? 'default' : 'crosshair';
    // A finger held on the map is a long-press, not a call for iOS's callout.
    canvas.style.setProperty('-webkit-touch-callout', 'none');

    // Shift+drag is MapLibre's box zoom, here a selection's box (draw-select-box.ts), and it
    // swallows a shift-click, which straightens a stretch or selects a point. Double-click zoom
    // would fire on a quick pair of route clicks. Neither belongs in drawing mode.
    map.boxZoom.disable();
    map.doubleClickZoom.disable();

    const ctx: DrawContext = {
      map,
      canvas,
      refs,
      actions,
      drag: { idx: null, moved: false, modes: [undefined, undefined], before: null },
      pan: { isSpaceHeld: false },
      echo: { until: -Infinity, lastTouchEnd: -Infinity },
    };
    const { onMapClick, onLineClick, onPointContext, onMapContext } = clickHandlers(ctx);
    const mouse = mouseHandlers(ctx);
    const { onDragMove, onDragEnd, onPointDown, enterPoint, enterLine, leave } = mouse;
    const { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel, clearTimer } = touchHandlers(
      ctx,
      mouse,
    );
    const detachPen = penHandlers(ctx).attach();
    const detachHandles = handleDragHandlers(ctx).attach(HANDLE_DOT_LAYER);
    const detachBend = lineBendHandlers(ctx).attach();
    const detachBox = selectBoxHandlers(ctx).attach();

    // The line's handler first: MapLibre calls click listeners in the order
    // they were added, and a tap on the line that closes the point bar must
    // close it there, before onMapClick has cleared the selection it reads.
    map.on('click', HIT_LAYER, onLineClick);
    map.on('click', onMapClick);
    map.on('mousedown', POINT_LAYER, onPointDown);
    map.on('contextmenu', POINT_LAYER, onPointContext);
    map.on('contextmenu', onMapContext);
    map.on('touchstart', onTouchStart);
    map.on('touchmove', onTouchMove);
    map.on('touchend', onTouchEnd);
    map.on('touchcancel', onTouchCancel);
    const unhoverPoint = hoverLayer(map, POINT_LAYER, enterPoint, leave);
    const unhoverLine = hoverLayer(map, HIT_LAYER, enterLine, leave);
    // A press the page lost (the window left, the browser took back a pointer on the map) ends as
    // a release would: a mouse's gestures on the document's mouseup, a finger's as a cancel. Else
    // its hold (grab) would keep Undo, Redo and Delete off until the next press. A pointer
    // cancelled elsewhere, such as a thumb scrolling a panel, is not the press holding the map.
    const releaseAll = () => {
      if (!refs.holding.current) return;
      document.dispatchEvent(new MouseEvent('mouseup'));
      onTouchCancel();
      letGo(ctx);
    };
    window.addEventListener('blur', releaseAll);
    const container = map.getCanvasContainer();
    container.addEventListener('pointercancel', releaseAll);

    return () => {
      window.removeEventListener('blur', releaseAll);
      container.removeEventListener('pointercancel', releaseAll);
      detachPen();
      detachHandles();
      detachBend();
      detachBox();
      map.off('click', onMapClick);
      map.off('click', HIT_LAYER, onLineClick);
      map.off('mousedown', POINT_LAYER, onPointDown);
      map.off('contextmenu', POINT_LAYER, onPointContext);
      map.off('contextmenu', onMapContext);
      map.off('touchstart', onTouchStart);
      map.off('touchmove', onTouchMove);
      map.off('touchend', onTouchEnd);
      map.off('touchcancel', onTouchCancel);
      clearTimer();
      unhoverPoint();
      unhoverLine();
      map.off('mousemove', onDragMove);
      map.off('mouseup', onDragEnd);
      document.removeEventListener('mouseup', onDragEnd);
      letGo(ctx);
      map.boxZoom.enable();
      map.doubleClickZoom.enable();
      canvas.style.cursor = '';
      canvas.style.removeProperty('-webkit-touch-callout');
    };
  }, [map, drawing, refs, actions]);
}

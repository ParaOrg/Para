import type { MapMouseEvent } from 'maplibre-gl';

import { ROUTES_HIT_LAYER, tapBox } from '@/features/routes/map/tap';
import type { LngLat } from '@/shared/utils/geo';

import { nearestSpot } from './borrow';
import { fromFinger, isEcho, type DrawContext, type IndexedFeature } from './draw-context';
import { featureIds } from './draw-gestures';
import { CLOSING, HANDLE_DOT_LAYER, HIT_LAYER, POINT_LAYER, SELECTED_LAYER } from './draw-layers';
import { drawnGap, drawnPoint } from './drawn-index';
import { mapClickAction } from './map-click';
import { isToggleKey } from './selection';
import { insertedAt, placedAt } from './tap-point';
import { closeTargetOf, isNearClose } from './use-connect-hint';

/** A tap this many pixels off the line being extended does not pick a spot on it. */
const PICK_PX = 40;

/**
 * The drawing's clicks and right-clicks: a click on the map adds a point, on the line inserts one
 * (shift: straightens that stretch), inside a box at its centre when the stretch to it is snapped
 * (tap-point.ts); a right-click on a point deletes it and on a saved line asks to follow it; while
 * picking where an Extend leaves a line, a tap near it picks the spot. A mouse's click on a point
 * selects it, for the point bar; with Shift or Ctrl/⌘ held, adds it to the selection or takes it
 * out, and with points selected a miss keeps them, neither straightening nor inserting. A tap
 * that adds a point on a saved line offers to follow that line instead, which is the right-click's
 * job on a desktop; with the point bar open, the next click or tap on the map only closes it. A
 * click by the closing point ends the line on it, whatever is under (map-click.ts).
 */
export function clickHandlers(ctx: DrawContext) {
  const { map, refs } = ctx;
  const { setPicking, addPoint, insertPoint, deletePoint, toggleSegment } = ctx.actions;
  const { select, toggleSelect, showHandlesAt, setFollowOffer } = ctx.actions;

  /** A click on the line with the point bar open only closes it, inserting nothing. */
  const closesBar = () => {
    setFollowOffer(null);
    if (refs.selected.current.length === 0) return false;
    select(null);
    return true;
  };

  /**
   * After a finger adds a point on a saved line, while drawing a route that
   * has a point before it and follows no line yet: offer to follow that one.
   */
  const offerFollow = (e: MapMouseEvent, point: LngLat) => {
    if (!fromFinger(ctx) || refs.area.current || refs.join.current || refs.borrow.current) return;
    if (refs.points.current.length < 2 || !map.getLayer(ROUTES_HIT_LAYER)) return;
    const ids = featureIds(
      map.queryRenderedFeatures(tapBox(e.point, e.originalEvent), { layers: [ROUTES_HIT_LAYER] }),
    );
    if (ids.length > 0) setFollowOffer({ ids, at: point, point });
  };

  /**
   * A click anywhere but on a point or a handle deselects the point whose handles show, as a pen
   * tool's does: the point it places, if any, is a corner, with none to show.
   */
  const deselects = (e: MapMouseEvent) => {
    const on = map.queryRenderedFeatures(e.point, { layers: [POINT_LAYER, HANDLE_DOT_LAYER] });
    if (on.length === 0) showHandlesAt(null);
  };

  /** Choosing where a new route leaves a saved one: a tap near its line picks the nearest spot. */
  const pick = (e: MapMouseEvent) => {
    const p = refs.picking.current;
    const spot = p && nearestSpot(p.direction.segments ?? [], [e.lngLat.lng, e.lngLat.lat]);
    if (!p || !spot) return;
    const px = map.project(spot.point);
    if (Math.hypot(px.x - e.point.x, px.y - e.point.y) > PICK_PX) return;
    const next = { direction: p.direction, spot };
    refs.picking.current = next;
    setPicking(next);
  };

  const onMapClick = (e: MapMouseEvent) => {
    if (isEcho(ctx)) return;
    const keys = e.originalEvent;
    // Shift or Ctrl/⌘ with points selected adds or takes out: a miss keeps it all, handles too.
    const isAdding = (keys.shiftKey || isToggleKey(keys)) && refs.selected.current.length > 0;
    if (!isAdding) deselects(e);
    setFollowOffer(null);
    const under = (layers: string[]) => map.queryRenderedFeatures(e.point, { layers });
    const closeAt = closeTargetOf(map);
    const isOnLine = drawnGap(ctx, e.point, under([HIT_LAYER])[0]) !== null;
    // Then a selected point's ring is the point too. Off its dot, no press dragged it.
    const dot = under([POINT_LAYER])[0];
    const ring = isAdding && !dot ? under([SELECTED_LAYER])[0] : undefined;
    const action = mapClickAction({
      point: drawnPoint(ctx, e.point, dot ?? ring),
      // A handle is held (draw-handle-drag.ts). A line only where onLineClick acts: not an undone one.
      isOnLineOrHandle: isOnLine || under([HANDLE_DOT_LAYER]).length > 0,
      isNearClose: !!closeAt && isNearClose(map, e.point, closeAt),
      isFinger: fromFinger(ctx),
      isShift: keys.shiftKey,
      isToggle: isToggleKey(keys),
      isMoving: refs.moving.current,
      isPicking: refs.picking.current !== null,
      hasSelection: refs.selected.current.length > 0,
      hasDragged: ctx.drag.moved && !!dot,
    });
    // This click's alone: the next press on a point sets it afresh.
    ctx.drag.moved = false;
    if (action.kind === 'select') select(action.point);
    else if (action.kind === 'toggle') toggleSelect(action.point);
    else if (action.deselects) select(null);
    if (action.kind === 'pick') pick(e);
    // A copy: the drawing finds its points by identity.
    else if (action.kind === 'close' && closeAt) void addPoint([closeAt[0], closeAt[1]]);
    else if (action.kind === 'add') {
      const point = placedAt(refs, e.lngLat);
      void addPoint(point);
      offerFollow(e, point);
    }
  };

  const onLineClick = (e: MapMouseEvent & { features?: IndexedFeature[] }) => {
    const isShift = e.originalEvent.shiftKey;
    // Ctrl/⌘, or Shift with points selected, selects (map-click.ts): no insert, no straightening.
    const isAdding = isShift && refs.selected.current.length > 0;
    if (isEcho(ctx) || isToggleKey(e.originalEvent) || isAdding) return;
    // A click on a point's dot, Shift's too, selects it (onMapClick): no insert, no straightening.
    if (map.queryRenderedFeatures(e.point, { layers: [POINT_LAYER, HANDLE_DOT_LAYER] }).length > 0)
      return;
    const gap = drawnGap(ctx, e.point, e.features?.[0]);
    if (gap === null || closesBar()) return;
    // Move inserts no point; a shift-click still straightens the stretch.
    if (refs.moving.current && !isShift) return;
    // By the closing point (the first stretch's start) a click closes; Shift's still straightens.
    const closeAt = closeTargetOf(map);
    if (closeAt && !fromFinger(ctx) && !isShift && isNearClose(map, e.point, closeAt)) return;
    // Clicking the closing edge of a hotspot appends a corner: the ring
    // re-closes through the new point, which is what "insert here" means
    // on that edge. Nothing to straighten — area edges are already straight.
    if (gap === CLOSING) {
      if (!isShift) void addPoint([e.lngLat.lng, e.lngLat.lat]);
      return;
    }
    if (isShift) {
      if (!refs.area.current) void toggleSegment(gap);
    } else void insertPoint(gap, insertedAt(refs, gap, e.lngLat));
  };

  const onPointContext = (e: MapMouseEvent & { features?: IndexedFeature[] }) => {
    e.preventDefault();
    const idx = drawnPoint(ctx, e.point, e.features?.[0]);
    if (idx !== null) void deletePoint(idx);
  };

  // A right-click on a saved line — not on one of the drawing's points,
  // which deletes it — asks to join that line and follow it to its end.
  const onMapContext = (e: MapMouseEvent) => {
    if (refs.area.current || refs.picking.current || !refs.follow.current) return;
    if (!map.getLayer(ROUTES_HIT_LAYER)) return;
    if (map.queryRenderedFeatures(e.point, { layers: [POINT_LAYER] }).length > 0) return;
    const ids = featureIds(map.queryRenderedFeatures(e.point, { layers: [ROUTES_HIT_LAYER] }));
    if (ids.length === 0) return;
    e.preventDefault();
    refs.follow.current(ids, [e.lngLat.lng, e.lngLat.lat]);
  };

  return { onMapClick, onLineClick, onPointContext, onMapContext };
}

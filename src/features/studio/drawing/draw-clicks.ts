import type { MapMouseEvent } from 'maplibre-gl';

import { ROUTES_HIT_LAYER, tapBox } from '@/features/routes/map/tap';
import type { LngLat } from '@/shared/utils/geo';

import { nearestSpot } from './borrow';
import { fromFinger, isEcho, type DrawContext, type IndexedFeature } from './draw-context';
import { featureIds } from './draw-gestures';
import { CLOSING, HANDLE_DOT_LAYER, HIT_LAYER, POINT_LAYER } from './draw-layers';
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
 * out, never straightening or inserting through the line under it. A
 * tap that adds a point on a saved line offers to follow that line instead, which is the
 * right-click's job on a desktop; with the point bar open, the next click or tap on the map only
 * closes it. A click by the closing point ends the line on it, whatever is under (map-click.ts).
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
   * A click anywhere but on a point or a handle deselects the point whose
   * handles show, as a pen tool's does: the point it places, if any, is a
   * corner, with none to show.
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
    deselects(e);
    setFollowOffer(null);
    const under = (layers: string[]) => map.queryRenderedFeatures(e.point, { layers });
    const closeAt = closeTargetOf(map);
    const isOnLine = drawnGap(ctx, e.point, under([HIT_LAYER])[0]) !== null;
    const action = mapClickAction({
      point: drawnPoint(ctx, e.point, under([POINT_LAYER])[0]),
      // A handle is held (draw-handle-drag.ts). A line only where onLineClick acts: not an undone one.
      isOnLineOrHandle: isOnLine || under([HANDLE_DOT_LAYER]).length > 0,
      isNearClose: !!closeAt && isNearClose(map, e.point, closeAt),
      isFinger: fromFinger(ctx),
      isShift: e.originalEvent.shiftKey,
      isToggle: isToggleKey(e.originalEvent),
      isMoving: refs.moving.current,
      isPicking: refs.picking.current !== null,
      hasSelection: refs.selected.current.length > 0,
      hasDragged: ctx.drag.moved,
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
    // With Ctrl/⌘ held a click selects (map-click.ts), and on the line inserts nothing.
    if (isEcho(ctx) || isToggleKey(e.originalEvent)) return;
    // A click on a point's dot, Shift's too, selects it (onMapClick): no insert, no straightening.
    if (map.queryRenderedFeatures(e.point, { layers: [POINT_LAYER, HANDLE_DOT_LAYER] }).length > 0)
      return;
    const gap = drawnGap(ctx, e.point, e.features?.[0]);
    if (gap === null || closesBar()) return;
    // Move inserts no point; a shift-click still straightens the stretch.
    if (refs.moving.current && !e.originalEvent.shiftKey) return;
    // The line's first stretch starts at its closing point: there, a mouse's
    // click closes the line (onMapClick); a shift-click still straightens it.
    const closeAt = closeTargetOf(map);
    if (
      closeAt &&
      !fromFinger(ctx) &&
      !e.originalEvent.shiftKey &&
      isNearClose(map, e.point, closeAt)
    )
      return;
    // Clicking the closing edge of a hotspot appends a corner: the ring
    // re-closes through the new point, which is what "insert here" means
    // on that edge. Nothing to straighten — area edges are already straight.
    if (gap === CLOSING) {
      if (!e.originalEvent.shiftKey) void addPoint([e.lngLat.lng, e.lngLat.lat]);
      return;
    }
    if (e.originalEvent.shiftKey) {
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

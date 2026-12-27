import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import { featuresUnder } from '@/features/routes/map/hover-query';
import { useLayerReady } from '@/features/routes/map/layers';
import type { Segment } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';
import { HIT_LAYER, isGeoJSON } from './draw-layers';
import { POINT_LAYER } from './draw-point-layers';
import { drawnGap } from './drawn-index';
import { GHOST_SRC as SRC, addGhostLayer, ghostSpot, isGhostShown } from './ghost-dot';
import { HANDLE_DOT_LAYER } from './handle-layers';
import { hoverSource } from './hover-source';
import { hasSelection, isKeyedPress } from './selection';
import { insertedAt } from './tap-point';
import { closeTargetOf, isNearClose } from './use-connect-hint';

/**
 * The ghost dot: while the mouse is over the drawing's line, a small hollow dot with a plus
 * follows it along the line, where a click would insert a point (ghost-dot.ts). None over a
 * point, off the line, while a button is held, in Move, while a line is picked, with a point
 * selected, or with Shift or Ctrl/⌘ held, where a click inserts nothing; and none on a touch
 * screen, which has no hovering mouse. Its source is `draw-ghost`, which the suites read.
 */

/** What the ghost reads as the mouse moves: the drawing's own refs. */
type GhostRefs = Pick<
  DrawRefs,
  'points' | 'segments' | 'area' | 'hotspots' | 'moving' | 'picking' | 'selected' | 'entryPoint'
>;

/** The keys held, as a mouse or a key event reports them. */
interface Keys {
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}

/** The mouse as last seen over the map: where, whether a button was held, and the keys. */
interface Mouse {
  /** In the map's pixels. */
  point: [number, number];
  lngLat: { lng: number; lat: number };
  buttons: number;
  keys: Keys;
}

/**
 * The ghost. It moves with the mouse, and is worked out again as Shift or Ctrl/⌘ goes down or
 * up, and once the map has drawn a changed line (`segments`) under a mouse that has not moved.
 */
export function useGhostDot(
  map: MapLibreMap | null,
  isDrawing: boolean,
  segments: readonly Segment[],
  refs: GhostRefs,
): void {
  const isPointReady = useLayerReady(map, POINT_LAYER);
  const mouseRef = useRef<Mouse | null>(null);

  useEffect(() => {
    if (map && isPointReady) addGhostLayer(map, refs.area.current !== null);
  }, [map, isPointReady, refs]);

  useEffect(() => {
    const src = map?.getSource(SRC);
    if (!map || !isDrawing || !isPointReady || !isGeoJSON(src)) return;

    const ghost = hoverSource(src);
    const clear = ghost.clear;
    // `e`, the mouse's move, when it is one: the move's answer is shared (hover-query.ts).
    const show = (e?: MapMouseEvent) => {
      const mouse = mouseRef.current;
      if (!mouse) return clear();
      const under = (layers: string[]) =>
        e ? featuresUnder(map, e, layers) : map.queryRenderedFeatures(mouse.point, { layers });
      const [x, y] = mouse.point;
      const index = drawnGap({ map, refs }, { x, y }, under([HIT_LAYER])[0]);
      const closeAt = closeTargetOf(map);
      const isShown = isGhostShown({
        gap: index,
        isOnPoint: under([POINT_LAYER, HANDLE_DOT_LAYER]).length > 0,
        isNearClose: !!closeAt && isNearClose(map, mouse.point, closeAt),
        isPressed: mouse.buttons !== 0,
        // Ctrl alone on a Mac is its right-click, no insert either.
        isModified: mouse.keys.shiftKey || isKeyedPress(mouse.keys),
        isMoving: refs.moving.current,
        isPicking: refs.picking.current !== null,
        hasSelection: hasSelection(refs),
      });
      if (!isShown || index === null) return clear();
      const spot = ghostSpot(refs.segments.current, index, insertedAt(refs, index, mouse.lngLat));
      ghost.show({ type: 'Point', coordinates: spot });
    };
    const handleMove = (e: MapMouseEvent) => {
      const { buttons, shiftKey, ctrlKey, metaKey } = e.originalEvent;
      mouseRef.current = {
        point: [e.point.x, e.point.y],
        lngLat: { lng: e.lngLat.lng, lat: e.lngLat.lat },
        buttons,
        keys: { shiftKey, ctrlKey, metaKey },
      };
      show(e);
    };
    // A key down or up changes what a click there would do; so may Escape, letting a point go.
    const handleKey = (e: KeyboardEvent) => {
      const mouse = mouseRef.current;
      if (!mouse) return;
      mouse.keys = { shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey };
      show();
    };
    // Pressed, a button is held until the mouse next moves or lets go: a drag, never a click.
    const handleDown = () => {
      if (mouseRef.current) mouseRef.current.buttons = 1;
      clear();
    };
    // Let go, no button is held: a line redrawn under a still mouse shows its ghost again.
    const handleUp = () => {
      if (mouseRef.current) mouseRef.current.buttons = 0;
    };
    const handleOut = () => {
      mouseRef.current = null;
      clear();
    };

    map.on('mousemove', handleMove);
    map.on('mousedown', handleDown);
    map.on('mouseup', handleUp);
    map.on('mouseout', handleOut);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('keyup', handleKey);
    // The line changed under a still mouse: once the map has drawn it, the ghost is read again.
    const handleIdle = () => show();
    map.once('idle', handleIdle);
    return () => {
      map.off('mousemove', handleMove);
      map.off('mousedown', handleDown);
      map.off('mouseup', handleUp);
      map.off('mouseout', handleOut);
      map.off('idle', handleIdle);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('keyup', handleKey);
      clear();
    };
  }, [map, isDrawing, isPointReady, segments, refs]);
}

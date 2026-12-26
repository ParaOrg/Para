import type { MapLibreMap, MapMouseEvent, Point } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';

import { featuresUnder } from '@/features/routes/map/hover-query';
import type { LngLat, Segment } from '@/shared/utils/geo';

import { cursorLength } from './cursor-length';
import { HIT_LAYER, isGeoJSON } from './draw-layers';
import { POINT_LAYER } from './draw-point-layers';
import type { AreaTarget, Picking } from './drawing-types';
import { hoverSource } from './hover-source';
import { previewRoute } from './snap';
import { PREVIEW_SOURCE, usePreviewLayer } from './use-preview-layer';

/**
 * Snap's live preview: the road from the line's last point to the cursor, as
 * a click there would add it. As the cursor moves, a straight guide to it
 * shows at once, asking nothing; once the cursor has rested for PAUSE_MS the
 * router is asked, through router-fetch.ts's one-a-second queue, and its
 * road replaces the guide. A move or a press stops the wait (an ask sent is
 * let finish, for a click there), and an answer that comes after the drawing
 * or its mode has changed is dropped, so a stale road never paints. A click
 * routes and adds its own stretch; the preview only shows. Over the line or
 * a point, where a click inserts or drags, nothing is offered.
 *
 * None in Draw (freehand) or Move, for a hotspot, while a line is picked for Extend, or before
 * anything is drawn; and none on a touch screen, which has no resting cursor.
 */

/**
 * How long the cursor rests before the router is asked: shorter would ask at
 * every slowing of a sweep. The queue in router-fetch.ts still spaces the asks a
 * second apart.
 */
const PAUSE_MS = 120;

/** What the preview reads at the moment the cursor rests: the drawing's own refs. */
export interface SnapPreviewRefs {
  points: RefObject<LngLat[]>;
  segments: RefObject<Segment[]>;
  freehand: RefObject<boolean>;
  moving: RefObject<boolean>;
  area: RefObject<AreaTarget | null>;
  picking: RefObject<Picking | null>;
  join: RefObject<LngLat | null>;
}

/**
 * Where a click would route from: the last point, or the one just ahead of a
 * borrowed end, where clicks go in. Null when Snap would add nothing to route.
 */
export function previewFrom(
  points: readonly LngLat[],
  join: LngLat | null,
  isSnapping: boolean,
): LngLat | null {
  if (!isSnapping || points.length === 0) return null;
  const at = join ? points.indexOf(join) : -1;
  if (at === -1) return points[points.length - 1];
  return at > 0 ? points[at - 1] : null;
}

/**
 * The preview. `controlPoints` and `isPreviewOff` (Draw or Move, where Snap
 * offers nothing) are the drawing's state: any change to either (a key's
 * undo, D for Draw, V for Move) calls off what is offered, as a move does.
 */
export function useSnapPreview(
  map: MapLibreMap | null,
  isDrawing: boolean,
  controlPoints: readonly LngLat[],
  isPreviewOff: boolean,
  refs: SnapPreviewRefs,
): void {
  const isCasingReady = usePreviewLayer(map);

  useEffect(() => {
    const src = map?.getSource(PREVIEW_SOURCE);
    if (!map || !isDrawing || !isCasingReady || !isGeoJSON(src)) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let asking: AbortController | null = null;
    const { show: showShape, clear: clearShape } = hoverSource(src);
    const length = cursorLength(map, refs.segments.current);
    const clear = () => {
      clearShape();
      length.clear();
    };
    const callOff = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      asking?.abort();
      asking = null;
    };
    const stop = () => {
      callOff();
      clear();
    };
    const fromNow = () =>
      previewFrom(
        refs.points.current,
        refs.join.current,
        !refs.freehand.current &&
          !refs.moving.current &&
          !refs.area.current &&
          !refs.picking.current,
      );
    const show = (line: LngLat[], at: Point) => {
      showShape({ type: 'LineString', coordinates: line });
      // Before a borrowed end a click goes into the line, whose length it does not only add to.
      const join = refs.join.current;
      if (!join || !refs.points.current.includes(join)) length.show(at, line);
    };
    const ask = async (from: LngLat, to: LngLat, at: Point) => {
      const controller = new AbortController();
      asking = controller;
      let line: LngLat[];
      try {
        line = await previewRoute(from, to, controller.signal);
      } catch {
        // Refused, unreachable or called off: no road to offer, so the
        // straight guide stays, which is what a click there draws if the
        // router refuses it too. A click asks the router for itself.
        return;
      }
      // Called off, or the drawing moved on while the router answered.
      if (controller.signal.aborted || fromNow() !== from) return;
      show(line, at);
    };
    const handleMove = (e: MapMouseEvent) => {
      // What was offered goes, and is written over by the next guide if one is offered here.
      callOff();
      // A button held is a drag, of a point or of the map: nothing to offer.
      if (e.originalEvent.buttons !== 0) return clear();
      // Over the line a click inserts a point, over a point it drags: it adds no stretch.
      if (featuresUnder(map, e, [POINT_LAYER, HIT_LAYER]).length > 0) return clear();
      const from = fromNow();
      if (!from) return clear();
      const to: LngLat = [e.lngLat.lng, e.lngLat.lat];
      // The straight guide at once, until the road comes.
      show([from, to], e.point);
      timer = setTimeout(() => {
        timer = null;
        void ask(from, to, e.point);
      }, PAUSE_MS);
    };

    map.on('mousemove', handleMove);
    map.on('mousedown', stop);
    map.on('mouseout', stop);
    return () => {
      map.off('mousemove', handleMove);
      map.off('mousedown', stop);
      map.off('mouseout', stop);
      stop();
      length.remove();
    };
  }, [map, isDrawing, isCasingReady, controlPoints, isPreviewOff, refs]);
}

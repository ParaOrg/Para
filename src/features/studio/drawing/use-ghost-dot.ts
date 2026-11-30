import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { useLayerReady } from '@/features/routes/map/layers';
import type { LngLat } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';
import { HANDLE_DOT_LAYER, HIT_LAYER, POINT_LAYER, ROUTE_COLOUR, isGeoJSON } from './draw-layers';
import { GHOST_IMAGE, ghostImage, ghostSpot, isGhostShown } from './ghost-dot';
import { isToggleKey } from './selection';
import { placedAt } from './tap-point';
import { closeTargetOf, isNearClose } from './use-connect-hint';

/**
 * The ghost dot: while the mouse is over the drawing's line, a small hollow dot with a plus
 * follows it along the line, where a click would insert a point (ghost-dot.ts). None over a
 * point, off the line, while a button is held, in Move, while a line is picked, with a point
 * selected, or with Shift or Ctrl/⌘ held, where a click inserts nothing; and none on a touch
 * screen, which has no hovering mouse. Its source is `draw-ghost`, which the suites read.
 */

const SRC = 'draw-ghost';
const GHOST_LAYER = 'draw-ghost-dot';

const EMPTY = { type: 'FeatureCollection', features: [] } as const;

/** What the ghost reads as the mouse moves: the drawing's own refs. */
type GhostRefs = Pick<
  DrawRefs,
  'segments' | 'area' | 'hotspots' | 'moving' | 'picking' | 'selected'
>;

/**
 * The ghost. `controlPoints` is the drawing's: a change to it (a click that inserted, an undo)
 * takes the ghost away until the mouse next moves.
 */
export function useGhostDot(
  map: MapLibreMap | null,
  isDrawing: boolean,
  controlPoints: readonly LngLat[],
  refs: GhostRefs,
): void {
  const isPointReady = useLayerReady(map, POINT_LAYER);

  useEffect(() => {
    if (!map || !isPointReady || map.getSource(SRC)) return;
    map.addSource(SRC, { type: 'geojson', data: EMPTY });
    const pixelRatio = Math.max(1, Math.round(window.devicePixelRatio || 1));
    if (!map.hasImage(GHOST_IMAGE))
      map.addImage(GHOST_IMAGE, ghostImage(ROUTE_COLOUR, MAP_PAINT['Paint/casing'], pixelRatio), {
        pixelRatio,
      });
    // Over the line, under the points: it never shows over one.
    map.addLayer(
      {
        id: GHOST_LAYER,
        type: 'symbol',
        source: SRC,
        layout: {
          'icon-image': GHOST_IMAGE,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      POINT_LAYER,
    );
  }, [map, isPointReady]);

  useEffect(() => {
    const src = map?.getSource(SRC);
    if (!map || !isDrawing || !isPointReady || !isGeoJSON(src)) return;

    const clear = () => src.setData(EMPTY);
    const handleMove = (e: MapMouseEvent) => {
      const under = (layers: string[]) => map.queryRenderedFeatures(e.point, { layers });
      const index: unknown = under([HIT_LAYER])[0]?.properties?.index;
      const closeAt = closeTargetOf(map);
      const { buttons, shiftKey } = e.originalEvent;
      const isShown = isGhostShown({
        gap: typeof index === 'number' ? index : null,
        isOnPoint: under([POINT_LAYER, HANDLE_DOT_LAYER]).length > 0,
        isNearClose: !!closeAt && isNearClose(map, e.point, closeAt),
        isPressed: buttons !== 0,
        isModified: shiftKey || isToggleKey(e.originalEvent),
        isMoving: refs.moving.current,
        isPicking: refs.picking.current !== null,
        hasSelection: refs.selected.current.length > 0,
      });
      if (!isShown || typeof index !== 'number') return clear();
      const spot = ghostSpot(refs.segments.current, index, placedAt(refs, e.lngLat));
      src.setData({
        type: 'FeatureCollection',
        features: [
          { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: spot } },
        ],
      });
    };

    map.on('mousemove', handleMove);
    map.on('mousedown', clear);
    map.on('mouseout', clear);
    return () => {
      map.off('mousemove', handleMove);
      map.off('mousedown', clear);
      map.off('mouseout', clear);
      clear();
    };
  }, [map, isDrawing, isPointReady, controlPoints, refs]);
}

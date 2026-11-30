import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { CLICK_AFTER_MS, DRAG_PX, type DrawContext } from './draw-context';
import { isPastDrag } from './draw-gestures';
import { HANDLE_ARM_WIDTH, HANDLE_DOT_LAYER, ROUTE_COLOUR, isGeoJSON } from './draw-layers';
import { isToggleKey, pointsInBox } from './selection';

/**
 * A box to select by: a mouse's press with Ctrl (⌘ on a Mac) held and a drag draws it, and every
 * point inside it when let go joins the selection (selection.ts). A press let go without a drag
 * is a click, which adds the point under it or takes it out (map-click.ts). The box is drawn in
 * the line's colour, thin, as the handles' arms are, over a faint fill. A mouse's: a finger has
 * the point bar.
 */

/** The box's source; its two layers, the fill and the edge, are named after it. */
export const SELECT_BOX_SRC = 'draw-select-box';

const EMPTY = { type: 'FeatureCollection', features: [] } as const;

/** Its source and layers, on top of the drawing, the first time a drawing listens for it. */
function addBoxLayers(map: MapLibreMap): void {
  if (map.getSource(SELECT_BOX_SRC)) return;
  map.addSource(SELECT_BOX_SRC, { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: `${SELECT_BOX_SRC}-fill`,
    type: 'fill',
    source: SELECT_BOX_SRC,
    paint: { 'fill-color': ROUTE_COLOUR, 'fill-opacity': 0.08 },
  });
  map.addLayer({
    id: `${SELECT_BOX_SRC}-edge`,
    type: 'line',
    source: SELECT_BOX_SRC,
    paint: { 'line-color': ROUTE_COLOUR, 'line-width': HANDLE_ARM_WIDTH },
  });
}

export function selectBoxHandlers(ctx: DrawContext) {
  const { map, refs } = ctx;
  const { selectAlso } = ctx.actions;
  /** Where the press was, and where the pointer is now, in the map's pixels. */
  let box: { from: { x: number; y: number }; to: { x: number; y: number } } | null = null;

  const show = (): void => {
    const src = map.getSource(SELECT_BOX_SRC);
    if (!isGeoJSON(src)) return;
    if (!box) {
      src.setData(EMPTY);
      return;
    }
    const { from, to } = box;
    const corners = [from, { x: to.x, y: from.y }, to, { x: from.x, y: to.y }, from];
    const ring = corners.map(({ x, y }): LngLat => {
      const at = map.unproject([x, y]);
      return [at.lng, at.lat];
    });
    src.setData({
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [ring] },
    });
  };

  const onMove = (e: MapMouseEvent) => {
    if (!box) return;
    box.to = { x: e.point.x, y: e.point.y };
    show();
  };

  const onUp = () => {
    map.off('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    map.dragPan.enable();
    const drawn = box;
    box = null;
    show();
    // A press let go where it was is a click: map-click.ts answers it.
    if (!drawn || !isPastDrag(drawn.from, drawn.to, DRAG_PX)) return;
    ctx.echo.until = performance.now() + CLICK_AFTER_MS;
    const pixels = refs.points.current.map((c) => map.project(c));
    selectAlso(pointsInBox(pixels, drawn.from, drawn.to));
  };

  const onDown = (e: MapMouseEvent) => {
    if (e.originalEvent.button !== 0 || !isToggleKey(e.originalEvent)) return;
    if (refs.picking.current || ctx.pan.isSpaceHeld) return;
    // A curve's handle is held by its own drag (draw-handle-drag.ts).
    if (map.queryRenderedFeatures(e.point, { layers: [HANDLE_DOT_LAYER] }).length > 0) return;
    // Not the map's own Ctrl+drag, which turns it.
    e.preventDefault();
    const at = { x: e.point.x, y: e.point.y };
    box = { from: at, to: at };
    map.dragPan.disable();
    map.on('mousemove', onMove);
    // Let go over the toolbar, the box still ends.
    document.addEventListener('mouseup', onUp);
  };

  /** Everything the box listens to, on; and the function that turns it all off. */
  const attach = () => {
    addBoxLayers(map);
    map.on('mousedown', onDown);
    return () => {
      map.off('mousedown', onDown);
      map.off('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      box = null;
      show();
    };
  };

  return { attach };
}

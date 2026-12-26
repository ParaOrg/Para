import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';

import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import type { LngLat } from '@/shared/utils/geo';

import { CLICK_AFTER_MS, DRAG_PX, grab, letGo, type DrawContext } from './draw-context';
import { isPastDrag } from './draw-gestures';
import { EMPTY, isGeoJSON } from './draw-layers';
import { POINT_LAYER } from './draw-point-layers';
import { HANDLE_ARM_WIDTH, HANDLE_DOT_LAYER } from './handle-layers';
import { isBoxPress, isToggleKey, pointsInBox } from './selection';

/**
 * A box to select by: a mouse's press with Shift or Ctrl (⌘ on a Mac) held and a drag draws it,
 * as in Figma, and every point inside it when let go joins the selection (selection.ts). With
 * Shift alone a press on a point drags the point instead (draw-mouse.ts). A press let go without
 * a drag is a click, which adds the point under it or takes it out (map-click.ts). The box is
 * dashed in the brand's violet, as what is picked is, never in the line's own blue. A mouse's: a
 * finger has the point bar.
 */

/** The box's source; its two layers, the fill and the edge, are named after it. */
export const SELECT_BOX_SRC = 'draw-select-box';

const BOX_COLOUR = STUDIO_PAINT['Paint/draw-select-box'];

/** Its source and layers, on top of the drawing, the first time a drawing listens for it. */
function addBoxLayers(map: MapLibreMap): void {
  if (map.getSource(SELECT_BOX_SRC)) return;
  map.addSource(SELECT_BOX_SRC, { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: `${SELECT_BOX_SRC}-fill`,
    type: 'fill',
    source: SELECT_BOX_SRC,
    paint: { 'fill-color': BOX_COLOUR, 'fill-opacity': 0.14 },
  });
  map.addLayer({
    id: `${SELECT_BOX_SRC}-edge`,
    type: 'line',
    source: SELECT_BOX_SRC,
    paint: {
      'line-color': BOX_COLOUR,
      'line-width': HANDLE_ARM_WIDTH,
      'line-dasharray': [4, 2.5],
    },
  });
}

export function selectBoxHandlers(ctx: DrawContext) {
  const { map, refs } = ctx;
  const { selectAlso } = ctx.actions;
  /**
   * Where the press was, on the map, so that a zoom or a pan meanwhile keeps that corner on the
   * ground it was pressed on; and where the pointer is now, in the map's pixels.
   */
  let box: { from: LngLat; to: { x: number; y: number } } | null = null;

  /** The box's two corners in the map's pixels, as the map stands now. */
  const cornersOf = (b: NonNullable<typeof box>) => {
    const from = map.project(b.from);
    return { from: { x: from.x, y: from.y }, to: b.to };
  };

  const show = (): void => {
    const src = map.getSource(SELECT_BOX_SRC);
    if (!isGeoJSON(src)) return;
    if (!box) {
      src.setData(EMPTY);
      return;
    }
    const { from, to } = cornersOf(box);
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
    map.off('move', show);
    document.removeEventListener('mouseup', onUp);
    letGo(ctx);
    const drawn = box && cornersOf(box);
    box = null;
    show();
    // A press let go where it was is a click: map-click.ts answers it.
    if (!drawn || !isPastDrag(drawn.from, drawn.to, DRAG_PX)) return;
    ctx.echo.until = performance.now() + CLICK_AFTER_MS;
    const pixels = refs.points.current.map((c) => map.project(c));
    selectAlso(pointsInBox(pixels, drawn.from, drawn.to));
  };

  const onDown = (e: MapMouseEvent) => {
    const keys = e.originalEvent;
    if (keys.button !== 0 || !isBoxPress(keys) || refs.picking.current || ctx.pan.isSpaceHeld)
      return;
    // A curve's handle is held by its own drag (draw-handle-drag.ts), and without Ctrl/⌘ a point.
    const held = isToggleKey(keys) ? [HANDLE_DOT_LAYER] : [HANDLE_DOT_LAYER, POINT_LAYER];
    if (map.queryRenderedFeatures(e.point, { layers: held }).length > 0) return;
    // Not the map's own Ctrl+drag, which turns it.
    e.preventDefault();
    box = { from: [e.lngLat.lng, e.lngLat.lat], to: { x: e.point.x, y: e.point.y } };
    grab(ctx);
    map.on('mousemove', onMove);
    // A wheel's zoom meanwhile moves the pressed corner with the map: the box follows it.
    map.on('move', show);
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
      map.off('move', show);
      document.removeEventListener('mouseup', onUp);
      box = null;
      show();
    };
  };

  return { attach };
}

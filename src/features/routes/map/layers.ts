import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useState } from 'react';

/**
 * The layer ids one file paints and another places its own layers against.
 * The map's layer order is a contract between hooks — the green stretches go
 * under the routes' hit area, the babaan sides and the hotspots under the
 * routes' casing, the rest of a ride right above the lit line — and these
 * names are its terms; the headless suites read the same strings, so they
 * never change. A layer only its own file uses stays named there.
 */
export const LAYERS = {
  /** The routes' tap area, top of their stack: what paints on the lines goes under it. */
  routesHit: 'saved-routes-hit',
  /** The routes' white rim, bottom of their stack: what paints under the lines goes under it. */
  routesCasing: 'saved-routes-casing',
  /** The lit directions' line: what paints on the lit line alone, and under all else on it, goes right above it. */
  routesLit: 'saved-routes-selected',
  /** The hotspots' fill: a tap asks it for boxes. */
  hotspotsFill: 'saved-stops-fill',
  /** A hintuan's name. */
  hotspotsHintuanLabel: 'saved-stops-label-hintuan',
  /** A hotspot's pin at its box's middle, zoomed in, and its dot zoomed out: a tap asks them too. */
  hotspotsPin: 'saved-stops-pin',
  hotspotsDot: 'saved-stops-dot',
  /** The line being drawn: its rim, and its snapped and freehand stretches. */
  drawCasing: 'draw-line-casing',
  drawSnapped: 'draw-line-snapped',
  drawFreehand: 'draw-line-freehand',
} as const;

/**
 * How far past its edges each tile of the chevrons' source carries its
 * features, in pixels of the 512 px tile: 32, where MapLibre's default is
 * 128. A tile is drawn clipped to its own square, so what it carries past its
 * edge shows only as far as a shape reaches back in. A chevron is at most
 * 23 px from corner to corner (13 px across and 22 along, at zoom 20), so
 * none reaches from inside a tile to where it is cut. The same pixels either
 * way, then, and fewer chevrons laid out fifteen times a second: a trip
 * framed, 48 vertices in the tiles on screen -> 36; at zoom 16, 156 -> 65; at
 * zoom 19, 404 -> 215 (exposed builds).
 *
 * Not the lines and boxes (the routes, the green stretches, the hotspots, the
 * babaan sides). Where a tile cuts a line or a box's edge, the stretch inside
 * runs to the cut point, which geojson-vt rounds to the tile's grid
 * (transform.ts) and keeps where it simplifies the line's other points away
 * below the source's top zoom (clip.ts, tile.ts); a nearer cut turns that
 * stretch a little. With 32 px on them, on a phone-sized screenshot at DPR 2
 * the lines' edges changed by up to 41 levels of 255 (a trip at zoom 16,
 * 1,815 device pixels above its card), and a hotspot's at zoom 18.3 by up to
 * 25, and nothing else may change what a commuter sees (the owner's call).
 * What 32 px saved there, in vertices in the tiles on screen: at the opening
 * view, the routes 8,592 -> 2,723 (32%) and the hotspots 3,640 -> 1,598
 * (44%); a trip framed, 3,407 -> 2,959 (87%) and 4,013 -> 2,964 (74%). And in
 * opening the suites' maps of 5,000 directions and 510 hotspots, the main
 * thread's long tasks, at 32 px and at 128 (on the dev server in this
 * sandbox, runs taken in turn): scale-test 4.4 s and 5.55, medians of 16 runs
 * each, over its 5 s budget in 3 and in 12; studio-scale-test 9.9 s and
 * 13.35, 4 runs each, over its 10 s in 2 and in 4. With the lit layers
 * starting off (layer-switch.ts) and the studio reading its list once as it
 * opens (load-once.ts), both at 128: scale-test 4.45-4.55 s, over 5 s in 2 of
 * 20 runs; studio-scale-test 7.5 s, in none of 4. With the routes on before
 * the map's first frame, 'load' waiting for them, scale-test's 'load' came at
 * 5.3-6.3 s at 128: within the owner's budget for it, 7 s. Open question for
 * the owner: whether 32 px is worth edges moved by a fraction of a pixel. Not
 * the place wash's either: its dashes start counting where its ring was cut.
 * map-sources-test holds each source to its buffer, and every layer drawn
 * from each to it, at every zoom.
 */
export const TILE_BUFFER = 32;

/**
 * The id of the first layer of `type` in the map's drawing order, or
 * undefined. The same answer as `getStyle().layers.find(…)`, without the copy
 * of the whole style getStyle makes for it, every layer serialized and
 * cloned: the three a public map's load made (the routes', the hotspots' and
 * the status bar's) measured 6-15 ms at 4x CPU. getStyle leaves out custom
 * layers; their type is 'custom', which no caller asks for.
 */
export function firstLayerOfType(
  map: Pick<MapLibreMap, 'getLayersOrder' | 'getLayer'>,
  type: string,
): string | undefined {
  return map.getLayersOrder().find((id) => map.getLayer(id)?.type === type);
}

/**
 * The id of the layer drawn right after `id`, or undefined: what to hand
 * addLayer to put a layer right above `id`, as MapLibre places one only
 * before another. Undefined is the top of the stack, where a layer goes
 * when `id` is the last, or not there (a caller waits for it: useLayerReady).
 * Off getLayersOrder, as firstLayerOfType is, not getStyle's copy.
 */
export function layerAbove(
  map: Pick<MapLibreMap, 'getLayersOrder'>,
  id: string,
): string | undefined {
  const order = map.getLayersOrder();
  const at = order.indexOf(id);
  return at < 0 ? undefined : order[at + 1];
}

/**
 * Moves `id` right under `under` when it is drawn over it, as a design switch leaves a layer of
 * ours that goes under one of the design's own: carried to the top (basemap.ts' styleTransform),
 * while that one is added again where it belongs. A layer already under `under` is not moved, so
 * the `styledata` a move brings moves nothing more.
 */
export function keepLayerUnder(
  map: Pick<MapLibreMap, 'getLayersOrder' | 'moveLayer'>,
  id: string,
  under: string,
): void {
  const order = map.getLayersOrder();
  const below = order.indexOf(under);
  if (below >= 0 && order.indexOf(id) > below) map.moveLayer(id, under);
}

/**
 * Hides one saved thing from a hook's layers — the direction or hotspot the
 * studio is editing, which the editor draws itself — by `apply`, handed the
 * id to leave out ('' for none), and keeps in `applied` the id it last hid
 * (null for none, as the layers start). It applies an id whenever asked, and
 * none only when one was hidden before, to show it again. So the public map,
 * which never hides anything, sets no filter: each setFilter that changes a
 * filter has MapLibre check it against a copy of the whole style, and the
 * public map's eleven measured 13-18 ms at 4x CPU on every load, and split
 * the hotspots' fills into two buckets for the worker to lay out.
 */
export function applyHidden(
  applied: { current: string | null },
  hidden: string | null | undefined,
  apply: (id: string) => void,
): void {
  const next = hidden ?? null;
  if (applied.current === null && next === null) return;
  applied.current = next;
  apply(next ?? '');
}

/**
 * Lays a source out from `next` by `layOut`, unless it already is from that
 * very array: `laidOut` keeps the last. A hook's source is added with what is
 * loaded by then, and the hook's effect for what is loaded runs straight
 * after with the same array, which must not lay it all out a second time.
 * Anything loaded since is a new array, and is laid out.
 */
export function layOutOnce<T>(
  laidOut: { current: T | null },
  next: T,
  layOut: (next: T) => void,
): void {
  if (laidOut.current === next) return;
  laidOut.current = next;
  layOut(next);
}

/**
 * True once `id` is a layer on `map`, and checked again whenever the style
 * changes. An effect that places a layer against another hook's, looking once
 * and giving up for good when that one is not there yet, would make the order
 * the hooks are called in a silent contract. With this in its dependencies it
 * waits for the layer and runs when it arrives.
 */
export function useLayerReady(map: MapLibreMap | null, id: string): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!map) return;
    const check = () => setReady(!!map.getLayer(id));
    check();
    map.on('styledata', check);
    return () => {
      map.off('styledata', check);
    };
  }, [map, id]);
  return ready;
}

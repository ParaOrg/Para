import type { MapGeoJSONFeature, MapLibreMap, MapMouseEvent } from 'maplibre-gl';

/*
 * What is under the mouse, asked of the map once per mouse event. Several
 * hooks ask on every move (the hand over a line or a box, the drawing's
 * cursors, its ghost point and its previews), and each query of the rendered
 * features walks the tiles under the point. So the first to ask about an
 * event queries every layer any of them hovers, and the rest read that
 * answer for their own layers.
 */

/** One event's answer: the layers it was asked across, and the features under the point, topmost first. */
interface Answer {
  event: MouseEvent;
  x: number;
  y: number;
  layers: ReadonlySet<string>;
  features: MapGeoJSONFeature[];
}

const hovered = new WeakMap<MapLibreMap, Set<string>>();
const answers = new WeakMap<MapLibreMap, Answer>();

/**
 * The features of `layers` under the mouse at `e`, topmost first, as
 * `map.queryRenderedFeatures(e.point, { layers })` gives them: one layer's
 * features keep their order within the answer across all of them. A layer
 * not in the map's style has none.
 */
export function featuresUnder(
  map: MapLibreMap,
  e: MapMouseEvent,
  layers: readonly string[],
): MapGeoJSONFeature[] {
  const asked = hovered.get(map) ?? new Set<string>();
  hovered.set(map, asked);
  for (const layer of layers) asked.add(layer);
  const kept = answers.get(map);
  const isKept =
    kept?.event === e.originalEvent &&
    kept.x === e.point.x &&
    kept.y === e.point.y &&
    layers.every((layer) => kept.layers.has(layer));
  const answer: Answer = isKept ? kept : askMap(map, e, asked);
  answers.set(map, answer);
  return answer.features.filter((f) => layers.includes(f.layer.id));
}

/** One query of every layer hovered that is in the map's style. */
function askMap(map: MapLibreMap, e: MapMouseEvent, asked: ReadonlySet<string>): Answer {
  const drawn = [...asked].filter((layer) => map.getLayer(layer));
  const features = drawn.length ? map.queryRenderedFeatures(e.point, { layers: drawn }) : [];
  return { event: e.originalEvent, x: e.point.x, y: e.point.y, layers: new Set(asked), features };
}

/**
 * MapLibre's `mouseenter` and `mouseleave` on one layer, read from the shared
 * answer: `enter` as the mouse comes over the layer's features, `leave` as it
 * leaves them or the map. MapLibre's own pair queries the map on every move,
 * for each layer bound. With `keep`, only the features it keeps count as
 * under the mouse. Returns the undo.
 */
export function hoverLayer(
  map: MapLibreMap,
  layer: string,
  enter: (e: MapMouseEvent) => void,
  leave: (e: MapMouseEvent) => void,
  keep: (feature: MapGeoJSONFeature) => boolean = () => true,
): () => void {
  let isOver = false;
  const handleMove = (e: MapMouseEvent) => {
    const isUnder = featuresUnder(map, e, [layer]).some(keep);
    if (isUnder === isOver) return;
    isOver = isUnder;
    if (isUnder) enter(e);
    else leave(e);
  };
  const handleOut = (e: MapMouseEvent) => {
    if (!isOver) return;
    isOver = false;
    leave(e);
  };
  map.on('mousemove', handleMove);
  map.on('mouseout', handleOut);
  return () => {
    map.off('mousemove', handleMove);
    map.off('mouseout', handleOut);
  };
}

import type { MapGeoJSONFeature, MapLibreMap } from 'maplibre-gl';

/**
 * How much further, in px on the screen, the next route's line must be than the nearest's for a
 * tap to be the nearest route's alone. Under it the finger is between lines or on a shared road,
 * and the route list asks which (the owner, 2026-11-23: a tap on one line sometimes listed two).
 */
export const CLEAR_PX = 10;

interface Point {
  x: number;
  y: number;
}

/**
 * How a route's feature is drawn on a map, by its properties and the zoom: the pieces of its line,
 * each offset px to the right of its drawing way. Set by the public map's stripes
 * (stripe-source.ts), so a tap is measured to the piece of stripe it lands on. Null, or a map with
 * none set, draws the feature on its centreline.
 */
type DrawnPieces = (
  properties: Record<string, unknown>,
  zoom: number,
) => readonly { line: readonly (readonly number[])[]; px: number }[] | null;
const drawnPieces = new WeakMap<object, DrawnPieces>();

/** Measure taps on `map` to its features as `drawn` draws them. */
export function setDrawnPieces(map: object, drawn: DrawnPieces): void {
  drawnPieces.set(map, drawn);
}

/** `a` moved `px` to the right of the way from `a` to `b` (on the screen, y down). */
function shifted(a: Point, b: Point, px: number): [Point, Point] {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (px === 0 || length === 0) return [a, b];
  const [nx, ny] = [(-(b.y - a.y) / length) * px, ((b.x - a.x) / length) * px];
  return [
    { x: a.x + nx, y: a.y + ny },
    { x: b.x + nx, y: b.y + ny },
  ];
}

/**
 * How far from a tap a drawn piece's segment is measured, in px: past the finger's box's corner
 * (28 px), the widest tap target's half (24.35 px at 18: the lanes' widest reach, 21.35 px, and
 * 3 px of padding), the widest stripe's offset (about 18 px) and CLEAR_PX, with room to spare. A
 * piece is a direction's whole line, so the rest of it is never projected; a route left with none
 * of its segments this near is clearly not nearest.
 */
const MEASURED_PX = 100;

/** The map's area within MEASURED_PX of `p`, as [west, south, east, north]. */
function areaAround(map: MapLibreMap, p: Point): [number, number, number, number] {
  const corners = [-1, 1].flatMap((dx) =>
    [-1, 1].map((dy) => map.unproject([p.x + dx * MEASURED_PX, p.y + dy * MEASURED_PX])),
  );
  const [lngs, lats] = [corners.map((c) => c.lng), corners.map((c) => c.lat)];
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

/** Whether the segment a–b lies wholly to one side of `area`. */
const isAside = (
  [west, south, east, north]: number[],
  [ax = 0, ay = 0]: readonly number[],
  [bx = 0, by = 0]: readonly number[],
): boolean =>
  (ax < west && bx < west) ||
  (ax > east && bx > east) ||
  (ay < south && by < south) ||
  (ay > north && by > north);

/** How far `p` is from the segment a–b, in px. */
function toSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length2 = dx * dx + dy * dy;
  const t =
    length2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * The route lines a finger's box caught, cut to the one route whose line is clearly nearest the
 * tap: CLEAR_PX nearer, as the screen draws them, than any other route's. Otherwise all of them,
 * for the list. A route's directions are one (`routeId`), as the list counts them. Any feature
 * without a line's geometry keeps them all.
 */
export function clearlyNearest(
  map: MapLibreMap,
  p: Point,
  features: MapGeoJSONFeature[],
): MapGeoJSONFeature[] {
  const near: Record<string, number> = {};
  const drawn = drawnPieces.get(map);
  const zoom = drawn ? map.getZoom() : 0;
  const area = drawn ? areaAround(map, p) : null;
  const project = ([lng = 0, lat = 0]: readonly number[]) => map.project([lng, lat]);
  // A line the tiles cut is one feature a tile: its pieces are measured once.
  const measured = new Set<unknown>();
  for (const f of features) {
    const routeId: unknown = f.properties?.routeId;
    const g = f.geometry;
    const lines: readonly (readonly number[])[][] | null =
      g?.type === 'LineString'
        ? [g.coordinates]
        : g?.type === 'MultiLineString'
          ? g.coordinates
          : null;
    if (typeof routeId !== 'string' || !lines) return features;
    const pieces = drawn?.(f.properties, zoom);
    if (pieces) {
      if (measured.has(f.properties.id)) continue;
      measured.add(f.properties.id);
    }
    near[routeId] ??= Infinity;
    for (const { line, px } of pieces ?? lines.map((line) => ({ line, px: 0 }))) {
      let [a, before]: [Point | null, readonly number[] | null] = [null, null];
      for (const point of line) {
        if (before && !(pieces && area && isAside(area, before, point))) {
          a ??= project(before);
          const b = project(point);
          near[routeId] = Math.min(near[routeId], toSegment(p, ...shifted(a, b, px)));
          a = b;
        } else a = null;
        before = point;
      }
    }
  }
  const [first, second] = Object.entries(near).sort((x, y) => x[1] - y[1]);
  if (!first || !second || !Number.isFinite(first[1]) || second[1] - first[1] < CLEAR_PX)
    return features;
  return features.filter((f) => f.properties?.routeId === first[0]);
}

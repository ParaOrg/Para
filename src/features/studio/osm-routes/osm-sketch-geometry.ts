import type { LngLat } from '@/shared/utils/geo';

type Point = readonly [number, number];

export interface SketchBox {
  width: number;
  height: number;
  /** Kept clear on every side, for the ends' dots and names. */
  padding: number;
}

export interface Sketch {
  /** The line between its gaps, each run its own polyline. */
  runs: Point[][];
  /** Each gap, from the point before it to the point after it. */
  gaps: (readonly [Point, Point])[];
  stops: Point[];
  start: Point;
  end: Point;
}

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * A route's line drawn in a box (the drawer's sketch, 4998:3601): fitted whole, north up, the
 * east-west distances shrunk by the latitude so the shape is the map's. Not to scale between
 * routes. `gaps` are the indexes of the points each gap comes after (the route file's).
 */
export function sketchOf(
  line: readonly LngLat[],
  gaps: readonly number[],
  stops: readonly LngLat[],
  box: SketchBox,
): Sketch {
  const all = [...line, ...stops];
  const lngs = all.map(([lng]) => lng);
  const lats = all.map(([, lat]) => lat);
  const [west, east] = [Math.min(...lngs), Math.max(...lngs)];
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const shrink = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const spanX = Math.max((east - west) * shrink, 1e-9);
  const spanY = Math.max(north - south, 1e-9);
  const innerW = box.width - 2 * box.padding;
  const innerH = box.height - 2 * box.padding;
  const scale = Math.min(innerW / spanX, innerH / spanY);
  // Centred in the box along the side it does not fill.
  const offsetX = box.padding + (innerW - spanX * scale) / 2;
  const offsetY = box.padding + (innerH - spanY * scale) / 2;
  const toBox = ([lng, lat]: LngLat): Point => [
    round(offsetX + (lng - west) * shrink * scale),
    round(offsetY + (north - lat) * scale),
  ];

  const points = line.map(toBox);
  const cuts = [...gaps].filter((at) => at >= 0 && at < points.length - 1).sort((a, b) => a - b);
  const runs: Point[][] = [];
  let from = 0;
  for (const at of [...cuts, points.length - 1]) {
    runs.push(points.slice(from, at + 1));
    from = at + 1;
  }
  return {
    runs: runs.filter((run) => run.length > 0),
    gaps: cuts.flatMap((at) => {
      const [before, after] = [points[at], points[at + 1]];
      return before && after ? [[before, after] as const] : [];
    }),
    stops: stops.map(toBox),
    start: points[0] ?? [0, 0],
    end: points.at(-1) ?? [0, 0],
  };
}

import { M_PER_DEG, type LngLat } from '@/shared/utils/geo';

import type { TileAddress } from './walk-ways';

/*
 * A flat patch in metres around one point: x east, y north. Over the few
 * hundred metres of a walk it is off by far less than a tile's own rounding
 * (about 0.6 m at zoom 14).
 */

/** A point on the patch, in metres. */
export interface PlanePoint {
  x: number;
  y: number;
}

/** A box on the patch: west, south, east, north, in metres. */
export type PlaneBox = [number, number, number, number];

export interface Plane {
  toPlane: (point: LngLat) => PlanePoint;
  toLngLat: (point: PlanePoint) => LngLat;
}

/** The patch around `origin`. */
export function planeAround(origin: LngLat): Plane {
  const xScale = M_PER_DEG * Math.cos((origin[1] * Math.PI) / 180);
  return {
    toPlane: ([lng, lat]) => ({ x: (lng - origin[0]) * xScale, y: (lat - origin[1]) * M_PER_DEG }),
    toLngLat: ({ x, y }) => [origin[0] + x / xScale, origin[1] + y / M_PER_DEG],
  };
}

function tileLng(x: number, z: number): number {
  return (x / 2 ** z) * 360 - 180;
}

function tileLat(y: number, z: number): number {
  const n = Math.PI - (2 * Math.PI * y) / 2 ** z;
  return (Math.atan(Math.sinh(n)) * 180) / Math.PI;
}

/** A tile's own square on the patch, without the buffer it repeats of its neighbours. */
export function tileBox(plane: Plane, { z, x, y }: TileAddress): PlaneBox {
  const southWest = plane.toPlane([tileLng(x, z), tileLat(y + 1, z)]);
  const northEast = plane.toPlane([tileLng(x + 1, z), tileLat(y, z)]);
  return [southWest.x, southWest.y, northEast.x, northEast.y];
}

/** A piece of a line inside a box, and which of its ends the box's edge made. */
export interface ClippedLine {
  points: PlanePoint[];
  isStartCut: boolean;
  isEndCut: boolean;
}

/** Where segment a–b enters and leaves `box`, as fractions of it, or null if it misses (Liang–Barsky). */
function clipSegment(a: PlanePoint, b: PlanePoint, box: PlaneBox): [number, number] | null {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const bounds: [number, number][] = [
    [-dx, a.x - box[0]],
    [dx, box[2] - a.x],
    [-dy, a.y - box[1]],
    [dy, box[3] - a.y],
  ];
  let [enter, leave] = [0, 1];
  for (const [p, q] of bounds) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) enter = Math.max(enter, r);
    else leave = Math.min(leave, r);
    if (enter > leave) return null;
  }
  return [enter, leave];
}

function lerp(a: PlanePoint, b: PlanePoint, t: number): PlanePoint {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** The pieces of `line` inside `box`. */
export function clipLine(line: readonly PlanePoint[], box: PlaneBox): ClippedLine[] {
  const pieces: ClippedLine[] = [];
  let current: ClippedLine | null = null;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const span = clipSegment(a, b, box);
    if (!span) {
      current = null;
      continue;
    }
    const [enter, leave] = span;
    if (!current || enter > 0) {
      current = { points: [lerp(a, b, enter)], isStartCut: enter > 0, isEndCut: false };
      pieces.push(current);
    }
    current.points.push(lerp(a, b, leave));
    if (leave < 1) {
      current.isEndCut = true;
      current = null;
    }
  }
  return pieces.filter((piece) => piece.points.length >= 2);
}

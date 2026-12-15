/**
 * Where the OSM sketch's two end rows stand (osm-route-sketch.tsx): each the cards' Start or End
 * pill and the end's name, beside its end. Pure, so tests/unit/osm-sketch-ends-test.mjs can hold
 * it.
 */

type Point = readonly [number, number];

/** The sketch's box, as the sketch draws it. */
interface SketchBox {
  width: number;
  height: number;
}

/** One end's row, in the sketch's units, and which way its pill and name lean. */
export interface EndRow {
  x: number;
  y: number;
  width: number;
  /** In the box's left half the row reads right of its end; else it ends left of it. */
  isLeftHalf: boolean;
}

/** A row's height: the pill is 24 tall. */
export const ROW_HEIGHT = 24;
/** What a nudged row keeps clear of the other, so the two never touch. */
const ROW_GAP = 2;
/** An end this near the box's top has its row below it, as near the foot above it. */
const ROOM = 40;

function rowAt([x, y]: Point, isAbove: boolean, box: SketchBox): EndRow {
  const isLeftHalf = x < box.width / 2;
  const left = isLeftHalf ? x + 12 : 4;
  const right = isLeftHalf ? box.width - 4 : x - 12;
  const top = isAbove ? y - 12 - ROW_HEIGHT / 2 : y + 4;
  return { x: left, y: top, width: right - left, isLeftHalf };
}

const overlaps = (a: EndRow, b: EndRow): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + ROW_HEIGHT && b.y < a.y + ROW_HEIGHT;

/**
 * The start's row above its end where there is room, the end's row below its end where there is
 * room; and when the two would overlap, as a relation that nearly comes back on itself has them,
 * the end's row moved just clear of the start's, to whichever side is nearer and inside the box.
 */
export function endRows(start: Point, end: Point, box: SketchBox): [EndRow, EndRow] {
  const startRow = rowAt(start, start[1] > ROOM, box);
  const endRow = rowAt(end, end[1] > box.height - ROOM, box);
  if (!overlaps(startRow, endRow)) return [startRow, endRow];
  const clear = ROW_HEIGHT + ROW_GAP;
  const sides = [startRow.y + clear, startRow.y - clear]
    .filter((y) => y >= 0 && y <= box.height - ROW_HEIGHT)
    .sort((a, b) => Math.abs(a - endRow.y) - Math.abs(b - endRow.y));
  const y = sides[0] ?? startRow.y + clear;
  return [startRow, { ...endRow, y }];
}

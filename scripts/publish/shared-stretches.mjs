// Where directions share a road: for each two directions' lines, the metres they run together the
// same way and the metres they run together opposite ways. lane-sides.mjs settles each direction's
// lane side from them. Pure: lines in, metres out.
//
// Two lines run together where one comes within SHARE_WITHIN_M of the other, heading the same way
// or the opposite way within SHARE_HEADING_DEG, for SHARE_AT_LEAST_M or more without a break. A
// line is read in pieces of PIECE_M at most, each judged at its middle against the nearest piece
// of every other line near it, found through a grid, so a thousand lines stay fast. Lines that only
// cross are too short together, or too far off each other's heading, to count. A line that doubles
// back along its own street runs together with itself, opposite ways: no one side fits it there.
import { haversine, pointToSegmentM } from '../../src/shared/utils/geo.ts';
import { stepBetween } from '../../src/features/routes/model/compass-way.ts';

export const SHARE_WITHIN_M = 12;
export const SHARE_HEADING_DEG = 30;
export const SHARE_AT_LEAST_M = 100;
export const PIECE_M = 10;

/**
 * The grid's cell, in degrees: 33 m north to south, and more than SHARE_WITHIN_M plus half a piece
 * (17 m) east to west anywhere below 58° of latitude, so a piece near another is always in its
 * cell or a neighbouring one.
 */
const CELL_DEG = 0.0003;
/** The cosine two headings must reach, either way round, to run together. */
const MIN_COS = Math.cos((SHARE_HEADING_DEG * Math.PI) / 180);

const between = ([lng1, lat1], [lng2, lat2], t) => [
  lng1 + (lng2 - lng1) * t,
  lat1 + (lat2 - lat1) * t,
];
const cellOf = ([lng, lat]) => [Math.floor(lng / CELL_DEG), Math.floor(lat / CELL_DEG)];

/**
 * A line in pieces of PIECE_M at most: each its two ends, its middle, its length, its heading, how
 * far along the line its middle lies, where it starts (`at`: the index of the line's point before
 * it plus the share of the way on to the next), and which piece of the line it is (`index`).
 */
export function piecesOf(line) {
  const pieces = [];
  let walked = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const length = haversine(a, b);
    if (length === 0) continue;
    const [east, north] = stepBetween(a, b);
    const heading = [east / Math.hypot(east, north), north / Math.hypot(east, north)];
    const count = Math.ceil(length / PIECE_M);
    for (let k = 0; k < count; k++) {
      pieces.push({
        from: between(a, b, k / count),
        to: between(a, b, (k + 1) / count),
        middle: between(a, b, (k + 0.5) / count),
        length: length / count,
        heading,
        along: walked + (length * (k + 0.5)) / count,
        at: i - 1 + k / count,
        index: pieces.length,
      });
    }
    walked += length;
  }
  return pieces;
}

/** Every line's pieces, filed by the cell their middle falls in. */
export function gridOf(piecesByLine) {
  const grid = new Map();
  piecesByLine.forEach((pieces, line) => {
    for (const piece of pieces) {
      const key = cellOf(piece.middle).join();
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push({ line, piece });
    }
  });
  return grid;
}

/**
 * Each line `piece` runs together with, at its middle: line → whether the same way (`isSameWay`)
 * and the index of that line's piece nearest it (`index`). Its own line counts only where it comes
 * back the other way, away from the piece's own stretch.
 */
export function alongside(piece, own, grid) {
  const [x, y] = cellOf(piece.middle);
  const nearest = new Map();
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (const { line, piece: other } of grid.get([x + dx, y + dy].join()) ?? []) {
        if (line === own && Math.abs(other.along - piece.along) <= 2 * SHARE_WITHIN_M) continue;
        const metres = pointToSegmentM(piece.middle, other.from, other.to);
        if (metres <= SHARE_WITHIN_M && metres < (nearest.get(line)?.metres ?? Infinity)) {
          nearest.set(line, { metres, heading: other.heading, index: other.index });
        }
      }
    }
  }
  const together = new Map();
  for (const [line, { heading, index }] of nearest) {
    const cos = piece.heading[0] * heading[0] + piece.heading[1] * heading[1];
    if (Math.abs(cos) >= MIN_COS && !(line === own && cos > 0))
      together.set(line, { isSameWay: cos > 0, index });
  }
  return together;
}

/**
 * The stretches `lines` (each an array of [lng, lat]) share, by their indexes: for each two, `a`
 * below `b`, the metres they run together the same way (`isSameWay` true) and opposite ways, each
 * the mean of what either line measures along the other; and a line that doubles back, `a` and
 * `b` both its own, the metres it runs back along itself. Pairs that share nothing are left out.
 */
export function sharedStretches(lines) {
  const piecesByLine = lines.map(piecesOf);
  const grid = gridOf(piecesByLine);
  const measured = new Map();
  const add = (a, b, isSameWay, metres) => {
    const key = [Math.min(a, b), Math.max(a, b), isSameWay].join();
    measured.set(key, (measured.get(key) ?? 0) + metres / 2);
  };
  piecesByLine.forEach((pieces, own) => {
    const runs = new Map();
    const close = (line, run) => {
      if (run.metres >= SHARE_AT_LEAST_M) add(own, line, run.isSameWay, run.metres);
    };
    pieces.forEach((piece, at) => {
      for (const [line, { isSameWay }] of alongside(piece, own, grid)) {
        const run = runs.get(line);
        if (run && run.isSameWay === isSameWay && run.last === at - 1) {
          run.metres += piece.length;
          run.last = at;
        } else {
          if (run) close(line, run);
          runs.set(line, { isSameWay, metres: piece.length, last: at });
        }
      }
    });
    for (const [line, run] of runs) close(line, run);
  });
  return [...measured].map(([key, metres]) => {
    const [a, b, isSameWay] = key.split(',');
    return { a: Number(a), b: Number(b), isSameWay: isSameWay === 'true', metres };
  });
}

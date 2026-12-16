// Where each road direction's stripe steps sideways (CONTEXT.md, Lane): its line cut into stretches
// by the set of road modes running alongside it, each stretch's start written into the direction's
// line file with its place, so the map packs the stripes towards the road's centre without working
// out a stretch on the phone. Pure: directions and their lane sides in, breaks out.
//
// A break is [at, place]. `at` is where the stretch starts along the file's line: the index of the
// line's point before it plus the share of the way on to the next. `place` is the set of modes
// alongside, the direction's own among them, one bit a lane from the left of the road (the EDSA
// Carousel 1, bus 2, jeep 4, UV Express 8, E-Jeep 16), times the side of the road the set is read
// from: +1 or −1, as a lane side is. The map packs the set's stripes side by side, centred on the
// road, in that order, and draws the direction's at its own (src/features/routes/map/packing.ts).
//
// Alongside is shared-stretches.mjs's rule, read at each of the line's 10 m pieces. A stretch
// shorter than SHORTEST_STRETCH_M keeps the packing before it, the shortest first, so a stripe
// doesn't jiggle where a route turns a corner beside another. An off-centre direction reads the set
// from its own lane side. A jeep, in the centre lane, has none: it reads the set from the sides of
// the other modes running with it, so it lands on the other side of them from where they are.
import { laneOf } from '../../src/features/routes/model/lanes.ts';
import { alongside, gridOf, piecesOf } from './shared-stretches.mjs';

/** A stretch shorter than this keeps the packing before it. */
export const SHORTEST_STRETCH_M = 100;

/** A lane's bit in a place: −2 (the Carousel's) is 1, up to +2 (E-Jeep's), 16. */
export const laneBit = (lane) => 1 << (lane + 2);

/** Whether a direction (the app's shape, its full line) has a stripe: drawn, and of a road mode. */
const isStriped = (v) => (v.shape?.coordinates?.length ?? 0) > 1 && laneOf(v) !== null;

/**
 * The place of piece `at` of line `own` (`lanes`, `sides` and `ids` by line): its lane's bit and
 * those of the lines alongside it, read from its side. A set of one is the same either side, so it
 * is read from +1.
 */
function placeOf(piece, own, grid, { lanes, sides, ids }) {
  let mask = laneBit(lanes[own]);
  let vote = 0;
  for (const [line, isSameWay] of alongside(piece, own, grid)) {
    mask |= laneBit(lanes[line]);
    if (lanes[line] !== 0) vote += (sides.get(ids[line]) ?? 1) * (isSameWay ? 1 : -1);
  }
  if ((mask & (mask - 1)) === 0) return mask;
  const side = lanes[own] !== 0 ? (sides.get(ids[own]) ?? 1) : vote < 0 ? -1 : 1;
  return side * mask;
}

/** Each piece's place, in runs of the same: where each starts, its place, its metres. */
function runsOf(pieces, places) {
  const runs = [];
  pieces.forEach((piece, i) => {
    const last = runs[runs.length - 1];
    if (last && last.place === places[i]) last.metres += piece.length;
    else runs.push({ at: piece.at, place: places[i], metres: piece.length });
  });
  return runs;
}

/**
 * `runs` with each shorter than SHORTEST_STRETCH_M given the place before it (the first, the one
 * after it), the shortest first, and joined to its neighbours where they then agree.
 */
function smoothed(runs) {
  const out = runs.map((run) => ({ ...run }));
  for (;;) {
    let shortest = -1;
    out.forEach((run, i) => {
      if (run.metres < SHORTEST_STRETCH_M && (shortest < 0 || run.metres < out[shortest].metres))
        shortest = i;
    });
    if (shortest < 0 || out.length < 2) return out;
    const into = shortest > 0 ? shortest - 1 : 1;
    out[shortest].place = out[into].place;
    for (let i = out.length - 1; i > 0; i--) {
      if (out[i].place !== out[i - 1].place) continue;
      out[i - 1].metres += out[i].metres;
      out.splice(i, 1);
    }
  }
}

/** `at` to a thousandth of the way between two points: within a few metres on the longest. */
const rounded = (at) => Math.round(at * 1000) / 1000;

/**
 * Every striped direction's breaks, by id: `directions` in the app's shape, each with its full
 * line as its line file carries it; `sides`, the lane sides by id (lane-sides.mjs). The rows are
 * read in id order, so the same rows always give the same breaks.
 */
export function stripeBreaks(directions, sides) {
  const striped = directions
    .filter(isStriped)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const of = { lanes: striped.map(laneOf), sides, ids: striped.map((v) => v.id) };
  const piecesByLine = striped.map((v) => piecesOf(v.shape.coordinates));
  const grid = gridOf(piecesByLine);
  const breaks = new Map();
  piecesByLine.forEach((pieces, own) => {
    if (pieces.length === 0) return;
    const places = pieces.map((piece) => placeOf(piece, own, grid, of));
    breaks.set(
      striped[own].id,
      smoothed(runsOf(pieces, places)).map((run, i) => [i === 0 ? 0 : rounded(run.at), run.place]),
    );
  });
  return breaks;
}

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
// Alongside is shared-stretches.mjs's rule, read at each of the line's 10 m pieces; each piece is
// linked to the nearest piece of every line alongside it, both ways. Every line on a road must
// draw the same set there, or two stripes of one mode, or one over another, show. "Within 12 m of
// me" doesn't give that on a wide road: a line in the middle is near both edges, the edges aren't
// near each other. So each piece's set takes in its linked pieces' sets until none grows (spread).
// Two lines alongside each other for less than SHORTEST_STRETCH_M aren't linked at all, so a stripe
// doesn't jiggle where a route turns a corner beside another (linksOf), and a stretch that short
// left on a line, where it leaves one road and joins another, keeps the packing before it, the
// shortest first (smooth). Smoothing is a line's own, so the sets are spread once more after it: a
// stretch smoothed away that a line beside it keeps comes back. An off-centre direction reads
// the set from its own lane side. A jeep, in the centre lane, has none: it sits beside them, on the
// side its companions read from, taken from its links piece by piece (sidesOf), so it changes
// side where they do; a change of side shorter than SHORTEST_STRETCH_M is smoothed away.
import { laneOf } from '../../src/features/routes/model/lanes.ts';
import { alongside, gridOf, piecesOf } from './shared-stretches.mjs';

/** A stretch shorter than this keeps the packing before it. */
export const SHORTEST_STRETCH_M = 100;

/** A lane's bit in a place: −2 (the Carousel's) is 1, up to +2 (E-Jeep's), 16. */
export const laneBit = (lane) => 1 << (lane + 2);

/** Whether a direction (the app's shape, its full line) has a stripe: drawn, and of a road mode. */
const isStriped = (v) => (v.shape?.coordinates?.length ?? 0) > 1 && laneOf(v) !== null;

/**
 * Every piece's links, by line and piece: [line, piece, isSameWay] for each piece alongside it,
 * either way round (a piece another links to is linked back), its own line's doubling back aside,
 * and none where either line's run beside the other is under SHORTEST_STRETCH_M (shortRuns): those
 * are `unlinked`, in the same shape.
 */
function linksOf(piecesByLine, grid) {
  const links = piecesByLine.map((pieces) => pieces.map(() => new Map()));
  piecesByLine.forEach((pieces, own) =>
    pieces.forEach((piece, i) => {
      for (const [line, { isSameWay, index }] of alongside(piece, own, grid)) {
        if (line === own) continue;
        links[own][i].set(`${line},${index}`, [line, index, isSameWay]);
        links[line][index].set(`${own},${i}`, [own, i, isSameWay]);
      }
    }),
  );
  const short = shortRuns(links, piecesByLine);
  const isShort = (own, i, [line, index]) =>
    short.has(`${own},${i},${line}`) || short.has(`${line},${index},${own}`);
  const kept = (isKept) =>
    links.map((byPiece, own) =>
      byPiece.map((linked, i) => [...linked.values()].filter((l) => isShort(own, i, l) !== isKept)),
    );
  return { links: kept(true), unlinked: kept(false) };
}

/**
 * The pieces, as "line,piece,other line", in a run beside the other line of under
 * SHORTEST_STRETCH_M: its pieces beside it counted, across gaps shorter than that, so a run broken
 * where the two lines draw apart for a moment still counts whole.
 */
function shortRuns(links, piecesByLine) {
  const short = new Set();
  links.forEach((byPiece, own) => {
    const others = new Set(byPiece.flatMap((linked) => [...linked.values()].map(([line]) => line)));
    for (const other of others) {
      let run = { pieces: [], metres: 0, gap: 0 };
      const close = () => {
        if (run.metres < SHORTEST_STRETCH_M)
          for (const i of run.pieces) short.add(`${own},${i},${other}`);
      };
      byPiece.forEach((linked, i) => {
        const { length } = piecesByLine[own][i];
        if (![...linked.values()].some(([line]) => line === other)) {
          run.gap += length;
          return;
        }
        if (run.gap >= SHORTEST_STRETCH_M) {
          close();
          run = { pieces: [], metres: 0, gap: 0 };
        }
        run.pieces.push(i);
        run.metres += length;
        run.gap = 0;
      });
      close();
    }
  });
  return short;
}

/** Each piece's set grown by its links' sets until none grows. */
function spread(masks, links) {
  for (let changed = true; changed;) {
    changed = false;
    links.forEach((byPiece, own) =>
      byPiece.forEach((linked, i) => {
        let mask = masks[own][i];
        for (const [line, index] of linked) mask |= masks[line][index];
        if (mask === masks[own][i]) return;
        masks[own][i] = mask;
        changed = true;
      }),
    );
  }
}

/**
 * Each piece's side to read its set from: an off-centre direction's own; a jeep's, its links'
 * sides, turned where they run the other way, the most links winning, taken on through jeep links
 * where it has none of its own beside it (+1 where nothing settles it).
 */
function sidesOf(links, { lanes, sides, ids }) {
  const side = links.map((byPiece, line) =>
    byPiece.map(() => (lanes[line] !== 0 ? (sides.get(ids[line]) ?? 1) : 0)),
  );
  for (let changed = true; changed;) {
    changed = false;
    links.forEach((byPiece, line) => {
      if (lanes[line] !== 0) return;
      byPiece.forEach((linked, i) => {
        if (side[line][i] !== 0) return;
        const vote = linked.reduce((sum, [l, k, same]) => sum + side[l][k] * (same ? 1 : -1), 0);
        if (vote === 0) return;
        side[line][i] = Math.sign(vote);
        changed = true;
      });
    });
  }
  return side.map((byPiece) => byPiece.map((s) => s || 1));
}

/**
 * `values`, a value a piece of a line, with each run of one value shorter than SHORTEST_STRETCH_M
 * given the value of the run beside it that `from` names (-1 for none: the run stays), the
 * shortest first, joined to its neighbours where they then agree.
 */
function smooth(values, pieces, from) {
  const runs = [];
  pieces.forEach((piece, i) => {
    const last = runs.at(-1);
    if (last && last.value === values[i]) {
      last.metres += piece.length;
      last.end = i;
    } else runs.push({ value: values[i], metres: piece.length, start: i, end: i });
  });
  for (;;) {
    let [shortest, source] = [-1, -1];
    runs.forEach((run, i) => {
      if (run.metres >= SHORTEST_STRETCH_M) return;
      if (shortest >= 0 && run.metres >= runs[shortest].metres) return;
      const k = from(runs, i);
      if (k < 0) return;
      shortest = i;
      source = k;
    });
    if (shortest < 0) return;
    const run = runs[shortest];
    run.value = runs[source].value;
    for (let i = run.start; i <= run.end; i++) values[i] = run.value;
    for (let i = runs.length - 1; i > 0; i--) {
      if (runs[i].value !== runs[i - 1].value) continue;
      runs[i - 1].metres += runs[i].metres;
      runs[i - 1].end = runs[i].end;
      runs.splice(i, 1);
    }
  }
}

/** A short run of sets takes the set before it (the first, the one after it). */
const setBefore = (runs, i) => (runs.length < 2 ? -1 : i > 0 ? i - 1 : 1);

/** A short run of places takes the side of a run of the same set beside it, the one before first. */
const sameSetBeside = (runs, i) =>
  [i - 1, i + 1].find((k) => Math.abs(runs[k]?.value ?? 0) === Math.abs(runs[i].value)) ?? -1;

/** `at` to a thousandth of the way between two points: within a few metres on the longest. */
const rounded = (at) => Math.round(at * 1000) / 1000;

/** Whether a set holds one mode alone. */
const isSingle = (mask) => (mask & (mask - 1)) === 0;

/** A set of one is the same either side, so it is read from +1. */
const placeOf = (mask, side) => (isSingle(mask) ? mask : side * mask);

/** A line's pieces' places as runs of one place: [the first piece of the run, its place]. */
const runsOf = (places) =>
  places.flatMap((place, i) => (i > 0 && places[i - 1] === place ? [] : [[i, place]]));

/**
 * Every striped direction's breaks, by id (`breaks`), and how well the lines on a road agree, in
 * metres of a piece beside a piece of another line, each line counting its own: `linkedMetres`,
 * all of them; `disagreeMetres`, where the two draw different sets; `sideSplitMetres`, where they
 * draw the same set read from opposite sides of the road, and `jeepSideSplitMetres`, those of them
 * with a jeep on either side; and, of lines beside each other too briefly to be linked,
 * `unlinkedDisagreeMetres` and `longestUnlinkedDisagreeMetres` (unlinkedDisagreement). `directions` in the app's shape, each with its full line as its line
 * file carries it; `sides`, the lane sides by id (lane-sides.mjs). The rows are read in id order,
 * so the same rows always give the same breaks.
 */
export function stripeBreaks(directions, sides) {
  const striped = directions
    .filter(isStriped)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const of = { lanes: striped.map(laneOf), sides, ids: striped.map((v) => v.id) };
  const piecesByLine = striped.map((v) => piecesOf(v.shape.coordinates));
  const { links, unlinked } = linksOf(piecesByLine, gridOf(piecesByLine));
  const masks = piecesByLine.map((pieces, own) => pieces.map(() => laneBit(of.lanes[own])));
  spread(masks, links);
  piecesByLine.forEach((pieces, own) => smooth(masks[own], pieces, setBefore));
  spread(masks, links);
  // A jeep's side follows its companions' piece by piece, so it changes where they do, even within
  // one set; a change of side shorter than SHORTEST_STRETCH_M is smoothed away as a set's is.
  const sideOf = sidesOf(links, of);
  const places = masks.map((byPiece, own) => {
    const placed = byPiece.map((mask, i) => placeOf(mask, sideOf[own][i]));
    smooth(placed, piecesByLine[own], sameSetBeside);
    return placed;
  });
  const breaks = new Map();
  places.forEach((placed, own) => {
    const runs = runsOf(placed);
    if (runs.length === 0) return;
    const at = (first, i) => (i === 0 ? 0 : rounded(piecesByLine[own][first].at));
    breaks.set(
      of.ids[own],
      runs.map(([first, place], i) => [at(first, i), place]),
    );
  });
  const metres = {
    linkedMetres: 0,
    disagreeMetres: 0,
    sideSplitMetres: 0,
    jeepSideSplitMetres: 0,
    ...unlinkedDisagreement(unlinked, masks, piecesByLine),
  };
  links.forEach((byPiece, own) =>
    byPiece.forEach((linked, i) => {
      const { length } = piecesByLine[own][i];
      for (const [line, index, isSameWay] of linked) {
        metres.linkedMetres += length;
        const mask = masks[own][i];
        if (masks[line][index] !== mask) metres.disagreeMetres += length;
        else if (!isSingle(mask) && places[line][index] * (isSameWay ? 1 : -1) !== places[own][i]) {
          metres.sideSplitMetres += length;
          if (of.lanes[own] === 0 || of.lanes[line] === 0) metres.jeepSideSplitMetres += length;
        }
      }
    }),
  );
  return { breaks, ...metres };
}

/**
 * Where lines beside each other for under SHORTEST_STRETCH_M, so not linked, draw different sets:
 * metres, each line counting its own, and the longest run of it between two lines.
 */
function unlinkedDisagreement(unlinked, masks, piecesByLine) {
  let [unlinkedDisagreeMetres, longestUnlinkedDisagreeMetres] = [0, 0];
  unlinked.forEach((byPiece, own) => {
    let runs = new Map();
    byPiece.forEach((linked, i) => {
      const { length } = piecesByLine[own][i];
      const now = new Map();
      for (const [line, index] of linked) {
        if (masks[line][index] === masks[own][i] || now.has(line)) continue;
        unlinkedDisagreeMetres += length;
        now.set(line, (runs.get(line) ?? 0) + length);
      }
      for (const metres of runs.values())
        longestUnlinkedDisagreeMetres = Math.max(longestUnlinkedDisagreeMetres, metres);
      runs = now;
    });
    for (const metres of runs.values())
      longestUnlinkedDisagreeMetres = Math.max(longestUnlinkedDisagreeMetres, metres);
  });
  return { unlinkedDisagreeMetres, longestUnlinkedDisagreeMetres };
}

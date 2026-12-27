// Each direction's lane side (CONTEXT.md, Lane): +1 or −1, which the map multiplies its lane's
// offset by. MapLibre offsets a line to the right of its own drawing way, and the map draws
// whichever direction of a route faces the commuter, so the side is agreed here, once, from the
// stretches the directions share (shared-stretches.mjs): two that run a stretch the same way take
// the same side, two that run it opposite ways opposite sides. That puts a route's two directions
// on the same side of their road, and every route sharing the road with them, whatever its mode:
// a bus at −1 and a UV Express at +1 must not swap. Pure: directions in, sides out.
//
// The heaviest pairs are settled first (a union–find that carries which side each joins on: a
// maximum spanning forest), so where a group can't all agree, the lightest stretches are the ones
// left split, and reported. A direction that doubles back along its own street is split there
// whatever its side. Each group is then turned so its longest direction takes +1 when it runs
// north, or east on a line that runs mainly east–west, its first point to its last. The rows are
// read in id order, so the same rows always give the same sides. A new route that becomes a
// group's longest can turn the whole group, routes nobody touched among them.
import { lineLength } from '../../src/shared/utils/geo.ts';
import { boundOfStep, stepBetween } from '../../src/features/routes/model/compass-way.ts';
import { laneOf } from '../../src/features/routes/model/lanes.ts';
import { sharedStretches } from './shared-stretches.mjs';

/** A split pair worth a note in the data check: one the stripes visibly cross over on. */
export const SPLIT_NOTE_M = 200;

/** Whether a direction (the app's shape, its full line) needs a side: drawn, and off the centre lane. */
const needsSide = (v) => (v.shape?.coordinates?.length ?? 0) > 1 && (laneOf(v) ?? 0) !== 0;

/** +1 for a line that runs north, or east where mainly east–west, first point to last; else −1. */
function compassSide(line) {
  const bound = boundOfStep(stepBetween(line[0], line[line.length - 1]));
  return bound === 'Southbound' || bound === 'Westbound' ? -1 : 1;
}

/**
 * The lane side of every drawn direction off the centre lane, by id, and what the sides could not
 * settle: `split`, each pair by its ids with the metres it runs together that its sides disagree
 * on, heaviest first; `sharedMetres`, every pair's metres together, and `splitMetres`, the split's.
 */
export function laneSides(directions) {
  const drawn = directions
    .filter(needsSide)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const lines = drawn.map((v) => v.shape.coordinates);
  const pairs = sharedStretches(lines).sort(
    (p, q) =>
      q.metres - p.metres || p.a - q.a || p.b - q.b || Number(q.isSameWay) - Number(p.isSameWay),
  );
  const parent = drawn.map((_, i) => i);
  const size = drawn.map(() => 1);
  /** Whether each direction takes the other side from its parent's. */
  const flipped = drawn.map(() => false);
  const rootOf = (i) => {
    let isFlipped = false;
    for (; parent[i] !== i; i = parent[i]) isFlipped = isFlipped !== flipped[i];
    return [i, isFlipped];
  };
  const split = [];
  let sharedMetres = 0;
  for (const { a, b, isSameWay, metres } of pairs) {
    sharedMetres += metres;
    const [rootA, flipA] = rootOf(a);
    const [rootB, flipB] = rootOf(b);
    // Whether B's root must take the other side from A's for this pair to agree; in one group
    // already, whether the pair disagrees with it.
    const flip = (flipA !== flipB) !== !isSameWay;
    if (rootA === rootB) {
      if (flip) split.push({ a: drawn[a].id, b: drawn[b].id, metres });
      continue;
    }
    const [big, small] = size[rootA] >= size[rootB] ? [rootA, rootB] : [rootB, rootA];
    parent[small] = big;
    flipped[small] = flip;
    size[big] += size[small];
  }
  const longest = new Map();
  drawn.forEach((v, i) => {
    const [root] = rootOf(i);
    const metres = lineLength(lines[i]);
    if (metres > (longest.get(root)?.metres ?? -1)) longest.set(root, { i, metres });
  });
  const sides = new Map();
  drawn.forEach((v, i) => {
    const [root, isFlipped] = rootOf(i);
    const anchor = longest.get(root).i;
    const anchorSide = compassSide(lines[anchor]);
    sides.set(v.id, isFlipped === rootOf(anchor)[1] ? anchorSide : -anchorSide);
  });
  const splitMetres = split.reduce((sum, pair) => sum + pair.metres, 0);
  return { sides, split, sharedMetres, splitMetres };
}

/**
 * The data check's notes on lane sides (scripts/checks/check-map-data.mjs): each drawn direction
 * off the centre lane with no side, and each pair whose sides disagree for more than SPLIT_NOTE_M,
 * named. `directions` in the app's shape, each with its full line and the side the file gave it.
 */
export function laneSideNotes(directions) {
  const nameOf = new Map(
    directions.map((v) => [v.id, `${v.route?.name ?? v.routeId} · ${v.name ?? v.id}`]),
  );
  const missing = directions.filter((v) => needsSide(v) && v.laneSide === undefined);
  const { split } = laneSides(directions);
  return [
    ...(missing.length
      ? [
          `${missing.length} direction(s) off the centre lane have no lane side, so the map takes +1: ${missing.map((v) => nameOf.get(v.id)).join('; ')}`,
        ]
      : []),
    ...split
      .filter((pair) => pair.metres > SPLIT_NOTE_M)
      .map((pair) =>
        pair.a === pair.b
          ? `${nameOf.get(pair.a)} doubles back along its own street for ${Math.round(pair.metres)} m, so its stripe sits on both sides of the road there`
          : `${nameOf.get(pair.a)} and ${nameOf.get(pair.b)} share ${Math.round(pair.metres)} m their lane sides can't agree on, so their stripes sit on opposite sides of the road there`,
      ),
  ];
}

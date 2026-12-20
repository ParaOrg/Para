// Where a walk crosses a big road (trunk or primary) and how, from the OpenStreetMap nodes it
// passes (OSRM's `annotations=nodes`) and the walkable ways (scripts/router/road-facts.mjs). The
// owner's rules (.scratch/walking-router/README.md, section 6): a big road is crossed by a
// footbridge first, else on the ground at a junction or at a crossing with its own signals, never
// mid-block; a walk never goes along a trunk road.
//
// A ground crossing is a node where a big road the walk does not walk along lies on both sides of
// the walk (a road that only ends there, as lanes merging, is not crossed), or a short step along a
// big road's line, of no more than STEP_METRES, that leaves the walk on the road's other side: a
// walk that steps onto the line from the kerb and off it again to the same kerb (to a footbridge's
// stairs, say) walked along it; or a turn from one big road's line onto another's, as a walk on a
// line may be on either kerb. It is mid-block unless it is at one of the road's crossing points
// (road-facts.mjs), the rule the profile prices by. A footbridge is a footway, path or steps
// tagged as a bridge that the walk goes along.
import {
  BIG,
  findCrossingPoints,
  findHalves,
  metres,
  metresToJunction,
  metresToSegment,
  roadOf,
} from './road-facts.mjs';

const M_PER_DEG_LAT = 110_600;
const M_PER_DEG_LNG = 107_500; // at about 14.6° N
const STEP_METRES = 30;
const SAME_CROSSING_METRES = 60;
const TRUNK = new Set(['trunk', 'trunk_link']);
const FOOTLIKE = new Set(['footway', 'path', 'steps', 'pedestrian', 'corridor']);

const angleOf = ([a, b], [c, d]) => Math.atan2((d - b) * M_PER_DEG_LAT, (c - a) * M_PER_DEG_LNG);

/** What analyseWalk needs beside the ways: worked out once for every walk of a run. */
export const withRoadFacts = (index) => ({
  ...index,
  halves: findHalves(index),
  crossingPoints: findCrossingPoints(index),
});

/**
 * Each road (by name) that meets `node` on both sides of the walk from `back` to `ahead`, as one of
 * its ways: the walk crosses it there.
 */
function roadsCrossedAt(node, here, back, ahead, passing) {
  const turn = (angle) => (angle + 4 * Math.PI) % (2 * Math.PI);
  const toAhead = angleOf(here, ahead);
  const toBack = turn(angleOf(here, back) - toAhead);
  const sides = new Map(); // road → { way, left, right }
  for (const way of passing) {
    way.nodes.forEach((id, i) => {
      if (id !== node) return;
      for (const leg of [way.locations[i - 1], way.locations[i + 1]]) {
        if (!leg) continue;
        const angle = turn(angleOf(here, leg) - toAhead);
        const seen = sides.get(roadOf(way)) ?? { way, left: false, right: false };
        // Counter-clockwise from the way ahead to the way back is the walk's left.
        if (angle > 0 && angle < toBack) seen.left = true;
        if (angle > toBack) seen.right = true;
        sides.set(roadOf(way), seen);
      }
    });
  }
  return [...sides.values()].filter(({ left, right }) => left && right).map(({ way }) => way);
}

/** Which side of the way's line a point is on, by the line's nearest segment: 1, -1, or 0 on it. */
function sideOf(way, point) {
  let nearest = null;
  for (let i = 1; i < way.locations.length; i++) {
    const [a, b] = [way.locations[i - 1], way.locations[i]];
    const distance = metresToSegment(point, a, b);
    if (!nearest || distance < nearest.distance) {
      const cross =
        (b[0] - a[0]) * M_PER_DEG_LNG * (point[1] - a[1]) * M_PER_DEG_LAT -
        (b[1] - a[1]) * M_PER_DEG_LAT * (point[0] - a[0]) * M_PER_DEG_LNG;
      nearest = { distance, side: Math.sign(cross) };
    }
  }
  return nearest ? nearest.side : 0;
}

/**
 * The walk's ground crossings of big roads, the footbridges it uses, and the metres it goes along
 * trunk roads and along each big road's line. `index` is withRoadFacts' answer.
 */
export function analyseWalk(index, walk) {
  const { ways, waysOfNode, signalled, halves, crossingPoints } = index;
  const waysAt = (node) => (waysOfNode.get(node) ?? []).map((i) => ways[i]);
  const locationOf = (node) => {
    const way = waysAt(node)[0];
    return way ? way.locations[way.nodes.indexOf(node)] : null;
  };
  const crossings = [];
  const footbridges = new Set();
  const onBig = new Map(); // big way → where the walk stepped onto its line, and from which side
  const alongBig = new Map(); // road → metres along its line
  let along = 0;
  let alongTrunkMetres = 0;

  const addCrossing = (way, node) => {
    const toJunction = metresToJunction(index, way, way.nodes.indexOf(node));
    const isSignalledHere = signalled.has(node);
    const isMidBlock = !crossingPoints.has(node);
    const last = crossings.at(-1);
    // The other half of the same dual carriageway, just after: one crossing of the road, as good
    // as its worse half.
    const isOtherHalf =
      last &&
      last.road === roadOf(way) &&
      along - last.at < SAME_CROSSING_METRES &&
      halves.has(way.id) &&
      last.ways.every((id) => halves.has(id) && id !== way.id);
    if (isOtherHalf) {
      last.ways.push(way.id);
      last.halves += 1;
      last.isMidBlock ||= isMidBlock;
      last.isSignalled &&= isSignalledHere;
      last.toJunction =
        last.toJunction === null || toJunction === null
          ? null
          : Math.max(last.toJunction, Math.round(toJunction));
      return;
    }
    crossings.push({
      road: roadOf(way),
      at: along,
      toJunction: toJunction === null ? null : Math.round(toJunction),
      isSignalled: isSignalledHere,
      isMidBlock,
      halves: 1,
      ways: [way.id],
    });
  };

  for (let i = 0; i < walk.length; i++) {
    const node = walk[i];
    const [previous, next] = [walk[i - 1], walk[i + 1]];
    const here = locationOf(node);
    const there = next === undefined ? null : locationOf(next);
    const step = here && there ? metres(here, there) : 0;
    const shared = waysAt(node).filter((way) => next !== undefined && way.nodes.includes(next));
    if (shared.some((way) => FOOTLIKE.has(way.highway) && way.isBridge)) {
      for (const way of shared) if (way.isBridge) footbridges.add(way.name || `way ${way.id}`);
    }
    // A flyover is a trunk road too.
    if (shared.some((way) => TRUNK.has(way.highway))) alongTrunkMetres += step;
    for (const road of new Set(shared.filter((w) => BIG.has(w.highway)).map(roadOf))) {
      alongBig.set(road, (alongBig.get(road) ?? 0) + step);
    }
    if (i > 0 && i < walk.length - 1) {
      const passing = [];
      for (const way of waysAt(node).filter((w) => BIG.has(w.highway) && !w.isBridge)) {
        const fromIt = way.nodes.includes(previous);
        const ontoIt = way.nodes.includes(next);
        if (!fromIt && !ontoIt) passing.push(way);
        else if (!fromIt && ontoIt && !onBig.has(way)) {
          const before = locationOf(previous);
          onBig.set(way, { at: along, node, way, side: before ? sideOf(way, before) : 0 });
        } else if (fromIt && !ontoIt && onBig.has(way)) {
          // A short stretch on the big road's line, then off it: a crossing where it began.
          const stepped = onBig.get(way);
          onBig.delete(way);
          // The same road, split into another way: still on its line.
          const sameRoad = shared.find((o) => BIG.has(o.highway) && roadOf(o) === roadOf(way));
          if (sameRoad) onBig.set(sameRoad, stepped);
          else if (along - stepped.at <= STEP_METRES) {
            // Judged by the line it stepped onto, so a road drawn in pieces either way agrees.
            const side = there ? sideOf(stepped.way, there) : 0;
            const isSameKerb = side !== 0 && side === stepped.side;
            if (!isSameKerb) addCrossing(stepped.way, stepped.node);
          }
        }
      }
      const fromBig = waysAt(node).filter(
        (way) => BIG.has(way.highway) && !way.isBridge && way.nodes.includes(previous),
      );
      const ontoBig = shared.filter((way) => BIG.has(way.highway) && !way.isBridge);
      const isSameRoad = ontoBig.some((onto) =>
        fromBig.some((from) => roadOf(from) === roadOf(onto)),
      );
      if (fromBig.length && ontoBig.length && !isSameRoad) addCrossing(ontoBig[0], node);
      // The road the walk goes along is not crossed by it, in whatever pieces it is drawn.
      const walkedRoads = new Set([...fromBig, ...ontoBig].map(roadOf));
      const others = passing.filter((way) => !walkedRoads.has(roadOf(way)));
      const back = locationOf(previous);
      if (others.length && here && back && there) {
        for (const way of roadsCrossedAt(node, here, back, there, others)) addCrossing(way, node);
      }
    }
    along += step;
  }
  for (const crossing of crossings) crossing.at = Math.round(crossing.at);
  return {
    crossings,
    footbridges: [...footbridges],
    alongTrunkMetres: Math.round(alongTrunkMetres),
    alongMetres: Object.fromEntries([...alongBig].map(([road, m]) => [road, Math.round(m)])),
  };
}

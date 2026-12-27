import type { WalkGraph } from './walk-graph';
import { MinHeap } from './walk-heap';
import type { PlanePoint } from './walk-plane';
import { project } from './walk-segment-grid';
import { isGroundLevel } from './walk-ways';

/*
 * The cheapest walk on the graph from one point to another (A*, the straight
 * distance its guide). Neither point is on a street, so each is joined to the
 * streets near it at street level, by a short straight step costed above a
 * street's metre, so the walk takes the street, not a cut through a block.
 */

/** The farthest a walk's end may be from any street and still be joined to one, in metres. */
export const REACH_M = 150;
/** Streets this much farther than the nearest are tried too: the nearest may be a dead-end alley. */
const SLACK_M = 30;
const MAX_APPROACHES = 8;
/** What a metre off the streets costs, against a street's 1: inside a block, the way is not known. */
const OFF_STREET_FACTOR = 1.5;

export interface WalkPath {
  points: PlanePoint[];
  metres: number;
}

interface Link {
  to: number;
  metres: number;
  cost: number;
}

interface Approach {
  edge: number;
  t: number;
  point: PlanePoint;
  offMetres: number;
}

/** Where p meets the street-level edges near it, nearest first. */
function approaches({ nodes, edges }: WalkGraph, p: PlanePoint): Approach[] {
  const found: Approach[] = [];
  edges.forEach(({ from, to, level }, edge) => {
    if (!isGroundLevel(level)) return;
    const [a, b] = [nodes[from], nodes[to]];
    const { t, distance: offMetres } = project(p, a, b);
    const point = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
    if (offMetres <= REACH_M) found.push({ edge, t, point, offMetres });
  });
  found.sort((first, second) => first.offMetres - second.offMetres);
  const nearest = found.at(0)?.offMetres ?? 0;
  return found
    .filter((approach) => approach.offMetres <= nearest + SLACK_M)
    .slice(0, MAX_APPROACHES);
}

/** Why the graph gives no walk: an end is beyond REACH_M of every street, or no streets join them. */
export type NoWalk = 'far-from-streets' | 'no-path';

/** The cheapest walk from `start` to `goal` over `graph`. */
export function walkPath(graph: WalkGraph, start: PlanePoint, goal: PlanePoint): WalkPath | NoWalk {
  const { nodes, edges, edgesAt } = graph;
  const ends = [approaches(graph, start), approaches(graph, goal)];
  if (ends.some((near) => near.length === 0)) return 'far-from-streets';
  const at: PlanePoint[] = [...nodes, start, goal];
  const [START, GOAL] = [nodes.length, nodes.length + 1];
  const extra = new Map<number, Link[]>();
  const link = (from: number, to: number, metres: number, cost: number) => {
    for (const [p, q] of [
      [from, to],
      [to, from],
    ]) {
      const list = extra.get(p) ?? [];
      list.push({ to: q, metres, cost });
      extra.set(p, list);
    }
  };
  const onEdge = new Map<number, { node: number; t: number }[]>();
  for (const [index, near] of ends.entries()) {
    const end = index === 0 ? START : GOAL;
    for (const approach of near) {
      const node = at.push(approach.point) - 1;
      const { from, to, metres, cost } = edges[approach.edge];
      link(node, from, approach.t * metres, approach.t * cost);
      link(node, to, (1 - approach.t) * metres, (1 - approach.t) * cost);
      link(end, node, approach.offMetres, approach.offMetres * OFF_STREET_FACTOR);
      for (const other of onEdge.get(approach.edge) ?? []) {
        const share = Math.abs(other.t - approach.t);
        link(node, other.node, share * metres, share * cost);
      }
      onEdge.set(approach.edge, [...(onEdge.get(approach.edge) ?? []), { node, t: approach.t }]);
    }
  }

  const linksOf = (node: number): Link[] => {
    const own = (edgesAt[node] ?? []).map((index) => {
      const edge = edges[index];
      return { to: edge.from === node ? edge.to : edge.from, metres: edge.metres, cost: edge.cost };
    });
    return [...own, ...(extra.get(node) ?? [])];
  };
  const guide = (node: number) => Math.hypot(at[node].x - goal.x, at[node].y - goal.y);
  const cost = new Map<number, number>([[START, 0]]);
  const came = new Map<number, { from: number; metres: number }>();
  const open = new MinHeap();
  open.push(guide(START), START);
  while (open.size > 0) {
    const node = open.pop();
    if (node === GOAL) return trace(came, at, GOAL);
    const here = cost.get(node) ?? Infinity;
    for (const next of linksOf(node)) {
      const through = here + next.cost;
      if (through >= (cost.get(next.to) ?? Infinity)) continue;
      cost.set(next.to, through);
      came.set(next.to, { from: node, metres: next.metres });
      open.push(through + guide(next.to), next.to);
    }
  }
  return 'no-path';
}

function trace(
  came: Map<number, { from: number; metres: number }>,
  at: PlanePoint[],
  goal: number,
): WalkPath {
  const points = [at[goal]];
  let metres = 0;
  for (let step = came.get(goal); step; step = came.get(step.from)) {
    points.unshift(at[step.from]);
    metres += step.metres;
  }
  return { points, metres };
}

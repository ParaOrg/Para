import { nodeNetwork, type RawNetwork, type RawPoint } from './walk-noding';
import { clipLine, tileBox, type Plane, type PlaneBox, type PlanePoint } from './walk-plane';
import { walkKind, type WalkWay } from './walk-ways';

/*
 * The streets round a walk as a graph: a node where ways meet, an edge for
 * each piece of way between. Points of different tiles, or of ways that share
 * a junction, rarely land on exactly the same spot once rounded to the tile's
 * grid, so points within JOIN_M of each other become one node, if their
 * levels allow it (walk-noding.ts).
 */

/** How near two points must be to be one junction, in metres: a tile's grid step at z14 is about 0.6 m. */
export const JOIN_M = 1.5;

export interface WalkEdge {
  from: number;
  to: number;
  metres: number;
  /** What walking it costs: its metres times its way's cost factor. */
  cost: number;
  level: string;
}

export interface WalkGraph {
  nodes: PlanePoint[];
  edges: WalkEdge[];
  /** Each node's edges, by their index in `edges`, either way. */
  edgesAt: number[][];
}

function same(p: PlanePoint, q: PlanePoint): boolean {
  return p.x === q.x && p.y === q.y;
}

function last(points: readonly PlanePoint[]): PlanePoint {
  return points[points.length - 1];
}

/** The walkable ways inside `box`, as one network of points and segments. */
export function rawNetwork(ways: readonly WalkWay[], plane: Plane, box: PlaneBox): RawNetwork {
  const network: RawNetwork = { points: [], segments: [] };
  for (const way of ways) {
    const kind = walkKind(way.properties);
    if (!kind) continue;
    const own = way.tile ? tileBox(plane, way.tile) : null;
    for (const line of way.lines) {
      const projected = line.map(plane.toPlane);
      const inTile = own
        ? clipLine(projected, own)
        : [{ points: projected, isStartCut: false, isEndCut: false }];
      for (const tilePiece of inTile) {
        for (const piece of clipLine(tilePiece.points, box)) {
          const isStartFree =
            !piece.isStartCut &&
            !(tilePiece.isStartCut && same(piece.points[0], tilePiece.points[0]));
          const isEndFree =
            !piece.isEndCut &&
            !(tilePiece.isEndCut && same(last(piece.points), last(tilePiece.points)));
          const first = network.points.length;
          piece.points.forEach((point, k) => {
            const isEnd = k === 0 ? isStartFree : k === piece.points.length - 1 && isEndFree;
            network.points.push({ ...point, level: kind.level, isFree: isEnd });
            if (k > 0) {
              network.segments.push({
                a: first + k - 1,
                b: first + k,
                level: kind.level,
                costFactor: kind.costFactor,
              });
            }
          });
        }
      }
    }
  }
  return network;
}

function canJoin(p: RawPoint, q: RawPoint): boolean {
  return p.isFree || q.isFree || p.level === q.level;
}

/** Each point's junction: points within `joinM` that may meet share one (union–find over a grid). */
function junctions(points: readonly RawPoint[], joinM: number): number[] {
  const parent = points.map((_, index) => index);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const grid = new Map<string, number[]>();
  points.forEach((point, index) => {
    const [cx, cy] = [Math.floor(point.x / joinM), Math.floor(point.y / joinM)];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const other of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
          const near = Math.hypot(points[other].x - point.x, points[other].y - point.y) <= joinM;
          if (near && canJoin(point, points[other])) parent[find(index)] = find(other);
        }
      }
    }
    const key = `${cx},${cy}`;
    const cell = grid.get(key);
    if (cell) cell.push(index);
    else grid.set(key, [index]);
  });
  return points.map((_, index) => find(index));
}

/** The graph of the walkable ways of `ways` inside `box`. */
export function walkGraph(ways: readonly WalkWay[], plane: Plane, box: PlaneBox): WalkGraph {
  return graphOf(nodeNetwork(rawNetwork(ways, plane, box), JOIN_M));
}

/** The graph of a network: its points within JOIN_M joined where their levels allow. */
export function graphOf({ points, segments }: RawNetwork): WalkGraph {
  const roots = junctions(points, JOIN_M);
  const nodeOf = new Map<number, number>();
  const nodes: PlanePoint[] = [];
  const node = (root: number) => {
    let index = nodeOf.get(root);
    if (index === undefined) {
      index = nodes.push({ x: points[root].x, y: points[root].y }) - 1;
      nodeOf.set(root, index);
    }
    return index;
  };
  const edges: WalkEdge[] = [];
  const edgesAt: number[][] = [];
  for (const segment of segments) {
    const [from, to] = [node(roots[segment.a]), node(roots[segment.b])];
    if (from === to) continue;
    const metres = Math.hypot(nodes[to].x - nodes[from].x, nodes[to].y - nodes[from].y);
    edges.push({ from, to, metres, cost: metres * segment.costFactor, level: segment.level });
    for (const end of [from, to]) (edgesAt[end] ??= []).push(edges.length - 1);
  }
  for (let i = 0; i < nodes.length; i++) edgesAt[i] ??= [];
  return { nodes, edges, edgesAt };
}

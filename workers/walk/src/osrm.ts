// The walk asked of osrm-routed, and its answer turned into Para's (.scratch/walking-router/README.md,
// section 4). The rules live in the graph (router/para-foot.lua); this asks with `exclude=trunk`, so
// no walk goes along a trunk road, and refuses a walk whose weight holds a mid-block crossing.
import type { Point, Walk, WalkAnswer, WalkEnds } from './types';

/** A walk whose weight is this far over its walking time crossed a big road mid-block. */
export const NO_WALK_SECONDS = 1800;
/** How far an end may be from a walkable way. */
export const SNAP_RADIUS_METRES = 150;
/** The ends' most distance apart, in a straight line: the site Worker's `too_far` (section 2). */
export const MAX_ENDS_METRES = 2000;
export const ATTRIBUTION = '© OpenStreetMap contributors, ODbL';

const M_PER_DEG_LAT = 110_600;

/** The route request: two ends, the walk's line, never along a trunk road. */
export const routePath = (from: Point, to: Point): string =>
  `/route/v1/foot/${from.join(',')};${to.join(',')}` +
  `?overview=full&geometries=geojson&exclude=trunk` +
  `&radiuses=${SNAP_RADIUS_METRES};${SNAP_RADIUS_METRES}`;

const isPoint = (value: unknown): value is Point =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every((part) => typeof part === 'number' && Number.isFinite(part)) &&
  Math.abs(Number(value[0])) <= 180 &&
  Math.abs(Number(value[1])) <= 90;

const metresApart = ([a, b]: Point, [c, d]: Point): number =>
  Math.hypot((c - a) * M_PER_DEG_LAT * Math.cos((b * Math.PI) / 180), (d - b) * M_PER_DEG_LAT);

const field = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;

/** Two points no more than MAX_ENDS_METRES apart. The site Worker checks the map's box. */
export function isWalkEnds(value: unknown): value is WalkEnds {
  const [from, to] = [field(value, 'from'), field(value, 'to')];
  return isPoint(from) && isPoint(to) && metresApart(from, to) <= MAX_ENDS_METRES;
}

interface OsrmRoute {
  distance: number;
  duration: number;
  weight: number;
  geometry: { coordinates: Point[] };
}

function routeOf(body: unknown): OsrmRoute | null {
  const routes = field(body, 'routes');
  const route: unknown = Array.isArray(routes) ? routes[0] : undefined;
  const coordinates = field(field(route, 'geometry'), 'coordinates');
  const [distance, duration, weight] = ['distance', 'duration', 'weight'].map((key) =>
    field(route, key),
  );
  if (!Array.isArray(coordinates) || !coordinates.every(isPoint)) return null;
  if (![distance, duration, weight].every((n) => typeof n === 'number')) return null;
  return {
    distance: Number(distance),
    duration: Number(duration),
    weight: Number(weight),
    geometry: { coordinates },
  };
}

const roundPoint = ([lng, lat]: Point): Point => [
  Math.round(lng * 1e6) / 1e6,
  Math.round(lat * 1e6) / 1e6,
];

/** Para's answer from osrm-routed's: the walk, or why there is none. Throws on a broken answer. */
export function toWalkAnswer(status: number, body: unknown): WalkAnswer {
  const code = field(body, 'code');
  if (code === 'NoRoute' || code === 'NoSegment') return { walk: null, because: 'no-path' };
  const route = routeOf(body);
  if (status !== 200 || code !== 'Ok' || !route) throw new Error(`osrm-routed answered ${status}`);
  if (route.weight - route.duration > NO_WALK_SECONDS) return { walk: null, because: 'no-path' };
  const waypoints = field(body, 'waypoints');
  const stepOf = (end: number): number =>
    Math.round(
      Number(field(Array.isArray(waypoints) ? waypoints[end] : undefined, 'distance')) || 0,
    );
  const walk: Walk = {
    line: route.geometry.coordinates.map(roundPoint),
    metres: Math.round(route.distance),
    fromStepMetres: stepOf(0),
    toStepMetres: stepOf(1),
  };
  return { walk, attribution: ATTRIBUTION };
}

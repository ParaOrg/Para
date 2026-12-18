import type { LngLat } from '@/shared/utils/geo';

/*
 * Which of the basemap's ways a walker may use, read from the OpenMapTiles
 * `transportation` layer the map already loads (ADR 0007): its `class`,
 * `subclass`, `brunnel`, `layer`, `access`, `foot`, `ramp` and `indoor`.
 * One-way streets are ignored: they bind cars, not people on foot.
 */

/** A z/x/y tile address. */
export interface TileAddress {
  z: number;
  x: number;
  y: number;
}

/** One way from the `transportation` layer, its geometry already in lng/lat. */
export interface WalkWay {
  /** A line's points; a multi-line's lines; a pedestrian area's rings, walked round their edge. */
  lines: readonly (readonly LngLat[])[];
  properties: Readonly<Record<string, unknown>>;
  /** The tile it was read from (MapLibre's `_z`, `_x`, `_y`), so the copy in its buffer is cut off. */
  tile?: TileAddress;
}

/** How a walkable way is walked. */
export interface WalkKind {
  /** Ways meet only where their levels agree: `ground:0`, `bridge:1`, `tunnel:-1`… */
  level: string;
  /** Its cost per metre walked, 1 for a plain street: a little more for steps or a flyover. */
  costFactor: number;
}

/** Car roads a walker may use. Motorways (the Skyway, NLEX) are not among them. */
const ROAD_CLASSES = new Set([
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'minor',
  'service',
  'track',
]);
/**
 * Trunk is EDSA's main lanes, but also Roxas Boulevard, Bonifacio Drive and P. Tuazon, with
 * sidewalks and stops: walked where nothing else will do, and never over its flyovers.
 */
const TRUNK_FACTOR = 1.5;
/** Footway kinds a walker may use. Platforms and indoor corridors join no street in the tiles. */
const PATH_SUBCLASSES = new Set([
  'footway',
  'steps',
  'pedestrian',
  'path',
  'cycleway',
  'bridleway',
]);
/** `foot` values that open a way `access` closes. */
const FOOT_ALLOWED = new Set(['yes', 'designated', 'permissive']);

const STEPS_FACTOR = 1.3;
/** A road bridge may be a flyover, so the street under it wins a near tie. */
const ROAD_BRIDGE_FACTOR = 1.2;
/** A road whose footway is mapped beside it: that footway wins a tie. */
const SIDEPATH_FACTOR = 1.05;
/**
 * A way closed to the public (a campus's or a gated village's road) is walked only when nothing
 * else will do: it is how a walk that starts inside a campus gets out, and no walk cuts through one.
 */
const CLOSED_FACTOR = 3;

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function isClosed(properties: WalkWay['properties']): boolean {
  return text(properties.access) === 'no' && !FOOT_ALLOWED.has(text(properties.foot) ?? '');
}

function isWalkable(properties: WalkWay['properties']): boolean {
  const wayClass = text(properties.class);
  const foot = text(properties.foot);
  if (foot === 'no' || foot === 'private') return false;
  if (properties.indoor === 1 || properties.ramp === 1) return false;
  if (wayClass === 'pier') return true;
  if (wayClass === 'path') return PATH_SUBCLASSES.has(text(properties.subclass) ?? 'path');
  if (!ROAD_CLASSES.has(wayClass ?? '')) return false;
  // A car underpass (Quiapo's, Lawton's) has no footway; a pedestrian one is a `path`.
  if (text(properties.brunnel) === 'tunnel') return false;
  return !(wayClass === 'trunk' && text(properties.brunnel) === 'bridge');
}

/** How `properties`' way is walked, or null when a walker may not use it. */
export function walkKind(properties: WalkWay['properties']): WalkKind | null {
  if (!isWalkable(properties)) return null;
  const brunnel = text(properties.brunnel);
  const layer = typeof properties.layer === 'number' ? properties.layer : undefined;
  const isRoad = text(properties.class) !== 'path' && text(properties.class) !== 'pier';
  let costFactor = 1;
  if (text(properties.subclass) === 'steps') costFactor = STEPS_FACTOR;
  else if (isRoad && brunnel === 'bridge') costFactor = ROAD_BRIDGE_FACTOR;
  else if (text(properties.foot) === 'use_sidepath') costFactor = SIDEPATH_FACTOR;
  if (text(properties.class) === 'trunk') costFactor *= TRUNK_FACTOR;
  if (isClosed(properties)) costFactor *= CLOSED_FACTOR;
  if (brunnel === 'bridge') return { level: `bridge:${layer ?? 1}`, costFactor };
  if (brunnel === 'tunnel') return { level: `tunnel:${layer ?? -1}`, costFactor };
  return { level: `ground:${layer ?? 0}`, costFactor };
}

/** Whether ways at `level` are at street level, where a way's end may join them anywhere. */
export function isGroundLevel(level: string): boolean {
  return level.startsWith('ground:');
}

import type { GeoJSONFeature, MapLibreMap } from 'maplibre-gl';

import { M_PER_DEG, type LngLat } from '@/shared/utils/geo';

import type { WalkWay } from '../geo/walk-ways';

/** The basemap's source and the layer of it that holds its streets and footways (ADR 0007). */
const SOURCE = 'openmaptiles';
const SOURCE_LAYER = 'transportation';
/**
 * The shallowest tiles that hold every footway and alley. The basemap's deepest tiles are this
 * deep or deeper (OpenFreeMap's go to 15, Para's own to 14), and those the map has loaded are read.
 */
export const STREET_ZOOM = 14;
/** How far round the two ends the streets are read: as far as streetWalk looks (its MARGIN_M). */
const AROUND_M = 200;

type Box = [number, number, number, number];

/** The loaded tiles a walk's streets are read from (streetTilesAround). */
export interface StreetTiles {
  /** Every street in them; none unless some zoom's tiles are in at both ends. */
  features: GeoJSONFeature[];
  /** Which of the tiles round the walk are in, as one name: the same name, the same streets. */
  name: string;
  /** Every tile round the walk is in. One with no street, all sea, looks as if it is not. */
  isWhole: boolean;
}

/**
 * The tiles round a walk from `start` to `board` that the map has loaded, of one zoom: see
 * walkWaysAround for which. A tile that failed or is out of sight is not in, though the map says
 * its source is loaded.
 */
export function streetTilesAround(map: MapLibreMap, start: LngLat, board: LngLat): StreetTiles {
  const all = map.querySourceFeatures(SOURCE, { sourceLayer: SOURCE_LAYER });
  const deepest = all.reduce((z, feature) => Math.max(z, feature._z), STREET_ZOOM);
  const [west, south, east, north] = boxAround(start, board);
  for (let z = deepest; z >= STREET_ZOOM; z--) {
    const features = all.filter((feature) => feature._z === z);
    const loaded = new Set(features.map((feature) => `${feature._x}/${feature._y}`));
    if (!loaded.has(tileAt(start, z).join('/')) || !loaded.has(tileAt(board, z).join('/')))
      continue;
    const [left, top] = tileAt([west, north], z);
    const [right, bottom] = tileAt([east, south], z);
    const names: string[] = [];
    for (let x = left; x <= right; x++) {
      for (let y = top; y <= bottom; y++) names.push(`${x}/${y}`);
    }
    const isIn = names.filter((name) => loaded.has(name));
    return { features, name: [z, ...isIn].join(' '), isWhole: isIn.length === names.length };
  }
  return { features: [], name: '', isWhole: false };
}

/**
 * The basemap's ways round a walk from `start` to `board`, read from the tiles the map has loaded
 * (querySourceFeatures), each with the tile it came from so streetWalk cuts off the copy a tile
 * keeps of its neighbour's edge. Only one zoom's tiles: the deepest loaded at both ends, and none
 * shallower than STREET_ZOOM, which leave out the footways. Deeper tiles part loaded (the view
 * part in at z15, or fading in) give way to a shallower zoom whole at both ends. None unless some
 * zoom is, so a walk is never found through a gap where a tile is missing: it is then straight.
 */
export function walkWaysAround(map: MapLibreMap, start: LngLat, board: LngLat): WalkWay[] {
  return waysRound(streetTilesAround(map, start, board), start, board);
}

/** The ways of `tiles` round a walk from `start` to `board`. */
export function waysRound({ features }: StreetTiles, start: LngLat, board: LngLat): WalkWay[] {
  const box = boxAround(start, board);
  const ways: WalkWay[] = [];
  for (const feature of features) {
    const lines = linesOf(feature);
    if (lines.length === 0 || !lines.some((line) => meets(line, box))) continue;
    const tile = { z: feature._z, x: feature._x, y: feature._y };
    ways.push({ lines, properties: feature.properties, tile });
  }
  return ways;
}

/** The tile at zoom `z` that `point` is in: its x and y. */
function tileAt([lng, lat]: LngLat, z: number): [number, number] {
  const n = 2 ** z;
  const rad = (lat * Math.PI) / 180;
  const x = Math.floor(((lng + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  return [x, y];
}

/** The box round both ends, AROUND_M wider each way: west, south, east, north. */
function boxAround(start: LngLat, board: LngLat): Box {
  const latPad = AROUND_M / M_PER_DEG;
  const lngPad = latPad / Math.cos((start[1] * Math.PI) / 180);
  return [
    Math.min(start[0], board[0]) - lngPad,
    Math.min(start[1], board[1]) - latPad,
    Math.max(start[0], board[0]) + lngPad,
    Math.max(start[1], board[1]) + latPad,
  ];
}

/** Whether `line`'s own box meets `box`. */
function meets(line: readonly LngLat[], [west, south, east, north]: Box): boolean {
  const lngs = line.map((point) => point[0]);
  const lats = line.map((point) => point[1]);
  return (
    Math.min(...lngs) <= east &&
    Math.max(...lngs) >= west &&
    Math.min(...lats) <= north &&
    Math.max(...lats) >= south
  );
}

/** A feature's lines: a line's, a multi-line's, or a pedestrian area's rings. */
function linesOf(feature: GeoJSONFeature): LngLat[][] {
  const { geometry } = feature;
  switch (geometry.type) {
    case 'LineString':
      return [geometry.coordinates.map(toLngLat)];
    case 'MultiLineString':
    case 'Polygon':
      return geometry.coordinates.map((line: readonly number[][]) => line.map(toLngLat));
    case 'MultiPolygon':
      return geometry.coordinates.flat().map((line: readonly number[][]) => line.map(toLngLat));
    default:
      return [];
  }
}

function toLngLat(position: readonly number[]): LngLat {
  return [position[0], position[1]];
}

import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl';
import * as z from 'zod/mini';

import { STREET_CLASSES } from './quiet-roads';

/*
 * Monochrome's road widths (monochrome.ts), with its main roads wide close in (Figma, "Proposal:
 * Wide roads and name weight", option 1). Manila's big avenues are motorway, trunk or primary in
 * the tiles; from z13 they widen toward about half their true width, as Google and Apple draw
 * them close in, so the avenue a route runs along reads as one. A ramp keeps its narrow width, and
 * a bridge or an underpass is as wide as its road, so a road never narrows over a flyover. Up to
 * z13, and every other road at every zoom, keeps the width it had: a width per class and zoom, and
 * nothing more to download.
 */

/** Widths in screen pixels at `zooms`, along MapLibre's exponential curve of `base`. */
interface Curve {
  base: number;
  zooms: readonly number[];
  widths: readonly number[];
}

/** The kinds of road a width tells apart: the bridges' and underpasses' are Positron's, by kind. */
type Kind = 'motorway' | 'road' | 'street' | 'path';
const KINDS: readonly Kind[] = ['motorway', 'road', 'street', 'path'];

/** A layer's widths before the widening: a curve for each kind of road, on the same zooms. */
interface Widths {
  base: number;
  zooms: readonly number[];
  byKind: Record<Kind, readonly number[]>;
}

const CLASS: ExpressionSpecification = ['get', 'class'];

/** A motorway, a trunk or a primary road, not one of their ramps: the roads that widen. */
const IS_WIDE_ROAD: ExpressionSpecification = [
  'all',
  ['match', CLASS, ['motorway', 'trunk', 'primary'], true, false],
  ['!=', ['get', 'ramp'], 1],
];

/** Up to this zoom every road keeps its width. */
const WIDE_FROM_ZOOM = 13;
/** The page's table, and past z18 on as from z16 to z18. */
const WIDE_ZOOMS = [14, 16, 18, 20];
/** The main roads' white fill. */
const WIDE_FILL = [7.5, 16, 44, 121];
/** Their soft gray casing, both sides together, beyond the fill. */
const WIDE_CASING = [2, 3, 4, 5];

/** A curve's width at `zoom`, as MapLibre interpolates it; flat past either end. */
function widthAt({ base, zooms, widths }: Curve, zoom: number): number {
  const next = zooms.findIndex((at) => at >= zoom);
  if (next < 0) return widths[widths.length - 1];
  if (next === 0) return widths[0];
  const [z0, z1, w0, w1] = [zooms[next - 1], zooms[next], widths[next - 1], widths[next]];
  const progress =
    base === 1 ? (zoom - z0) / (z1 - z0) : (base ** (zoom - z0) - 1) / (base ** (z1 - z0) - 1);
  return w0 + (w1 - w0) * progress;
}

/** A road's width at `zoom` before the widening: one number, or one by its kind. */
function widthBefore(before: Widths, zoom: number): number | ExpressionSpecification {
  const curveOf = (kind: Kind) => ({ ...before, widths: before.byKind[kind] });
  const [motorway, road, street, path] = KINDS.map((kind) => widthAt(curveOf(kind), zoom));
  if (road === motorway && street === motorway && path === motorway) return motorway;
  return ['match', CLASS, 'motorway', motorway, STREET_CLASSES, street, 'path', path, road];
}

/**
 * `before`, with the main roads wide from z13: their fill, or for a casing their fill and casing.
 * Every zoom `before` has a stop at keeps one, so every other road runs along its own curve
 * exactly: an exponential curve split at a point on it is the same curve.
 */
function widened(before: Widths, isCasing: boolean): ExpressionSpecification {
  const wideAt = (widths: readonly number[], zoom: number) =>
    widthAt({ base: before.base, zooms: WIDE_ZOOMS, widths }, zoom);
  const zooms = [...new Set([...before.zooms, WIDE_FROM_ZOOM, ...WIDE_ZOOMS])];
  zooms.sort((a, b) => a - b);
  const stops = zooms.flatMap((zoom): (number | ExpressionSpecification)[] => {
    const own = widthBefore(before, zoom);
    if (zoom <= WIDE_FROM_ZOOM) return [zoom, own];
    const wide = wideAt(WIDE_FILL, zoom) + (isCasing ? wideAt(WIDE_CASING, zoom) : 0);
    return [zoom, ['case', IS_WIDE_ROAD, wide, own]];
  });
  return ['interpolate', ['exponential', before.base], ['zoom'], ...stops];
}

/** Positron's sizes for a bridge's or an underpass's white deck, the motorway's widest. */
const DECK: Widths = {
  base: 1.4,
  zooms: [6, 13, 20],
  byKind: { motorway: [1.3, 5, 30], road: [0.6, 4, 20], street: [0.3, 1.8, 20], path: [0, 1, 8] },
};
/** And for its edge, drawn from z13. */
const EDGE: Widths = {
  base: 1.4,
  zooms: [13, 20],
  byKind: { motorway: [7, 40], road: [6, 25], street: [3.5, 24], path: [2.5, 12] },
};

/** A bridge's or an underpass's deck, and its edge: as wide as the road on the ground. */
export const DECK_WIDTH = widened(DECK, false);
export const EDGE_WIDTH = widened(EDGE, true);

/** Positron's main road layers Monochrome keeps, and whether each is a casing. */
const POSITRON_ROADS = new Map<string, boolean>([
  ['highway_motorway_casing', true],
  ['highway_motorway_inner', false],
  ['tunnel_motorway_casing', true],
  ['tunnel_motorway_inner', false],
  ['highway_major_casing', true],
  ['highway_major_inner', false],
]);

/** Positron's road width: an exponential curve over the zoom, its stops plain numbers. */
const positronWidthSchema = z.tuple(
  [
    z.literal('interpolate'),
    z.tuple([z.literal('exponential'), z.number()]),
    z.tuple([z.literal('zoom')]),
  ],
  z.number(),
);

/** A layer's widths, one curve for every road it draws; none if its width is not such a curve. */
function positronWidths(width: unknown): Widths | undefined {
  const parsed = positronWidthSchema.safeParse(width);
  if (!parsed.success) return undefined;
  const [, [, base], , ...flat] = parsed.data;
  const zooms = flat.filter((_, i) => i % 2 === 0);
  const widths = flat.filter((_, i) => i % 2 === 1);
  if (zooms.length !== widths.length) return undefined;
  return { base, zooms, byKind: { motorway: widths, road: widths, street: widths, path: widths } };
}

/**
 * One of Positron's main road layers with the main roads wide, a casing's corners rounded so a
 * wide bend does not notch; any other layer, or a width not read here, as it is. Pure.
 */
export function wideRoad(l: LayerSpecification): LayerSpecification {
  const isCasing = POSITRON_ROADS.get(l.id);
  if (l.type !== 'line' || isCasing === undefined) return l;
  const before = positronWidths(l.paint?.['line-width']);
  if (!before) return l;
  const paint = { ...l.paint, 'line-width': widened(before, isCasing) };
  if (!isCasing) return { ...l, paint };
  return { ...l, layout: { ...l.layout, 'line-join': 'round' }, paint };
}

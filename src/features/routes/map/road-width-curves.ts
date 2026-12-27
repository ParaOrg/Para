import type { ExpressionSpecification } from 'maplibre-gl';

import { STREET_CLASSES } from './quiet-roads';

/*
 * The arithmetic of a road's width over the zoom (road-widths.ts): a curve's width at a zoom, as
 * MapLibre interpolates it, and a layer's widths before the widening, one curve for each kind of
 * road it draws.
 */

/** Widths in screen pixels at `zooms`, along MapLibre's exponential curve of `base`. */
export interface Curve {
  base: number;
  zooms: readonly number[];
  widths: readonly number[];
}

/** The kinds of road a width tells apart: the bridges' and underpasses' are Positron's, by kind. */
type Kind = 'motorway' | 'road' | 'street' | 'path';
const KINDS: readonly Kind[] = ['motorway', 'road', 'street', 'path'];

/** A layer's widths before the widening: a curve for each kind of road, on the same zooms. */
export interface Widths {
  base: number;
  zooms: readonly number[];
  byKind: Record<Kind, readonly number[]>;
}

export const CLASS: ExpressionSpecification = ['get', 'class'];

/** A curve's width at `zoom`, as MapLibre interpolates it; flat past either end. */
export function widthAt({ base, zooms, widths }: Curve, zoom: number): number {
  const next = zooms.findIndex((at) => at >= zoom);
  if (next < 0) return widths[widths.length - 1];
  if (next === 0) return widths[0];
  const [z0, z1, w0, w1] = [zooms[next - 1], zooms[next], widths[next - 1], widths[next]];
  const progress =
    base === 1 ? (zoom - z0) / (z1 - z0) : (base ** (zoom - z0) - 1) / (base ** (z1 - z0) - 1);
  return w0 + (w1 - w0) * progress;
}

/** A road's width at `zoom` before the widening: one number, or one by its kind. */
export function widthBefore(before: Widths, zoom: number): number | ExpressionSpecification {
  const curveOf = (kind: Kind) => ({ ...before, widths: before.byKind[kind] });
  const [motorway, road, street, path] = KINDS.map((kind) => widthAt(curveOf(kind), zoom));
  if (road === motorway && street === motorway && path === motorway) return motorway;
  return ['match', CLASS, 'motorway', motorway, STREET_CLASSES, street, 'path', path, road];
}

/** The same widths for every kind of road: a layer whose width is one curve for all it draws. */
export function oneCurve(base: number, zooms: number[], widths: number[]): Widths {
  return { base, zooms, byKind: { motorway: widths, road: widths, street: widths, path: widths } };
}

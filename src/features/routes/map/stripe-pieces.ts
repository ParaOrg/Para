import type { LngLat } from '@/shared/utils/geo';

import { offsetsAtStops } from './packing';
import { LANE_MODES, ACROSS, type StripeLivery } from './stripe-paint';
import type { StripeBreak } from '../model/stripe-breaks';

/*
 * A road direction's stripe cut into pieces at its breaks (model/stripe-breaks.ts), each drawn at
 * its packed place (packing.ts): what the stripes' source draws and what a tap is measured to.
 * Pure. Loaded only by the stripes' chunk.
 */

/** A stretch of a direction's line between two breaks: its points, its place, its offset at each stop. */
export interface StripePiece {
  line: LngLat[];
  /** 0 where the line brought no breaks: the stripe in its fixed lane. */
  place: number;
  offsets: number[];
}

/** The lane a route of `mode` is striped in: none for a train or the ferry. */
export const stripeLiveryOf = (mode: unknown): StripeLivery | null =>
  ACROSS.find((livery) => LANE_MODES[livery].some((m) => m === mode)) ?? null;

/** The point `at` along `line`: its point before it, and the share of the way on to the next. */
function pointAt(line: readonly LngLat[], at: number): LngLat | undefined {
  const i = Math.floor(at);
  const [a, b] = [line[i], line[i + 1]];
  if (!a || !b) return a ?? line[line.length - 1];
  const t = at - i;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Breaks `line` can be cut at: the first at its start, each further on, all within it, each a place. */
const isCuttable = (breaks: readonly StripeBreak[], line: readonly LngLat[]): boolean =>
  breaks[0]?.[0] === 0 &&
  breaks.every(
    ([at, place], i) =>
      Number.isFinite(at) &&
      at < line.length - 1 &&
      (i === 0 || at > (breaks[i - 1]?.[0] ?? Infinity)) &&
      Number.isInteger(place) &&
      place !== 0 &&
      Math.abs(place) < 32,
  );

/**
 * `line`, a direction's striped in `livery`, cut at `breaks` into pieces at their places; one piece
 * in its fixed lane, times its lane `side`, where it brought none or none it can be cut at.
 */
export function stripePieces(
  line: readonly LngLat[],
  livery: StripeLivery,
  breaks: readonly StripeBreak[] | undefined,
  side: number,
): StripePiece[] {
  if (line.length < 2) return [];
  if (!breaks || !isCuttable(breaks, line))
    return [{ line: [...line], place: 0, offsets: offsetsAtStops(livery, null, side) }];
  return breaks.map(([at, place], k) => {
    const end = breaks[k + 1]?.[0] ?? line.length - 1;
    const points: LngLat[] = [];
    for (let j = Math.floor(at) + 1; j < end; j++) {
      const point = line[j];
      if (point) points.push(point);
    }
    const [from, to] = [pointAt(line, at), pointAt(line, end)];
    return {
      line: [...(from ? [from] : []), ...points, ...(to ? [to] : [])],
      place,
      offsets: offsetsAtStops(livery, place, side),
    };
  });
}

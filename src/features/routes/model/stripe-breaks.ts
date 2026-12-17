/*
 * Where a road direction's stripe steps sideways (CONTEXT.md, Lane), as its line file brings them
 * (scripts/publish/stripe-breaks.mjs has the rule): kept by the line they came with, for the public
 * map's stripes (map/stripe-pieces.ts) to cut that line at.
 */

/**
 * Where a stretch starts along the line, as the index of the line's point before it plus the share
 * of the way on to the next, and its place: the modes alongside, a bit a lane from the left of the
 * road, times the side they are read from.
 */
export type StripeBreak = readonly [at: number, place: number];

// By the very line object read from the file (fetch-line.ts, readLineFile), which becomes the
// direction's `shape` as it is (useSavedRoutes), so the breaks are that line's and go with it.
const kept = new WeakMap<object, readonly StripeBreak[]>();

/** Keeps the breaks a line file brought under the line it brought (`shape`). */
export function keepStripeBreaks(shape: object, breaks: readonly StripeBreak[] | undefined): void {
  if (breaks) kept.set(shape, breaks);
}

/** The breaks the line file of `shape` brought: undefined for a line that brought none. */
export const stripeBreaksOf = (shape: object): readonly StripeBreak[] | undefined =>
  kept.get(shape);

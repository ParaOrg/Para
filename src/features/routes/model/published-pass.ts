import type { LngLat } from '@/shared/utils/geo';

import {
  boxesReached,
  passFeature,
  passKey,
  type BesideRef,
  type LinePass,
  type PassBox,
  type PassFeature,
} from './line-pass';
import { directionLine, type Direction } from './routes';

/*
 * The orange stretches a line file brought (line-pass.ts has why), kept by
 * the line they came with and painted only while they were worked out
 * against the boxes the app has.
 */

// The stretches each line file brought, by the very line object read from
// it (fetch-line.ts, fetchLine): that object becomes the direction's `shape`
// as it is (useSavedRoutes), so whatever is kept here is the stretches of
// that line and no other, and goes when the line does.
const published = new WeakMap<object, LinePass>();

const isPoint = (p: unknown): p is LngLat =>
  Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);

/** True for stretches as the publish writes them: each two points or more, each point two numbers. */
export function readablePass(pass: unknown): pass is LngLat[][] {
  return (
    Array.isArray(pass) && pass.every((s) => Array.isArray(s) && s.length >= 2 && s.every(isPoint))
  );
}

/**
 * Keeps the stretches a line file brought, under the line object it brought
 * (`shape`). A file without them, or with something else under their names,
 * keeps nothing, and that line's stretches are worked out on the phone
 * (stretchesPast). No `beside` is none; one that is not a list of boxes, each
 * an id and where its stretch lies along the line, with a stretch each (the
 * last of `pass`), keeps nothing either: a file written before the boxes
 * carried where they lie is one.
 */
export function keepLinePass(
  shape: object,
  file: { pass?: unknown; passKey?: unknown; beside?: unknown },
): void {
  const beside = file.beside ?? [];
  if (
    typeof file.passKey === 'string' &&
    readablePass(file.pass) &&
    readableBeside(beside) &&
    beside.length <= file.pass.length
  )
    published.set(shape, { pass: file.pass, passKey: file.passKey, beside });
}

/**
 * The direction's stretches past these boxes as its line file brought them,
 * when they were worked out against these very boxes (their key is the one
 * these give); null when its line brought none or they were worked out
 * against others, and the caller works them out (stretchesPast). Read
 * against the index's own boxes each time, so a line file that is newer or
 * older than the index is never painted with another map's hintuans.
 */
export function publishedStretches(v: Direction, boxes: readonly PassBox[]): PassFeature[] | null {
  const kept = v.shape ? published.get(v.shape) : undefined;
  if (!kept) return null;
  const line = directionLine(v);
  // The boxes the file says are beside the line, as the index has them: one the index lacks is another map's.
  const beside = kept.beside.flatMap(({ id, from, to }) => {
    const box = boxes.find((b) => b.hotspot.id === id);
    return box ? [{ box, from, to }] : [];
  });
  if (line.length < 2 || beside.length < kept.beside.length) return null;
  if (passKey(boxesReached(v, line, boxes), beside) !== kept.passKey) return null;
  return kept.pass.map((coordinates) => passFeature(v, coordinates));
}

/** True for a `beside` as the publish writes it: each box's id, and where its stretch lies along the line, in metres. */
function readableBeside(beside: unknown): beside is BesideRef[] {
  const isMetres = (m: unknown) => typeof m === 'number' && Number.isFinite(m);
  return (
    Array.isArray(beside) &&
    beside.every(
      (b: unknown) =>
        typeof b === 'object' &&
        b !== null &&
        'id' in b &&
        typeof b.id === 'string' &&
        'from' in b &&
        'to' in b &&
        isMetres(b.from) &&
        isMetres(b.to),
    )
  );
}

/** A beside stop a line file brought: its box, its stretch, and where that lies along the file's line. */
export interface PublishedBeside extends BesideRef {
  stretch: LngLat[];
}

/**
 * The beside stops the line file brought with this very line: the file lists
 * the boxes (`beside`), and their stretches come last in `pass`, one each, in
 * that order. For a ride's cut (beside-source.ts), which needs no more. None
 * when the line brought none.
 */
export function publishedBeside(v: Direction): PublishedBeside[] {
  const kept = v.shape ? published.get(v.shape) : undefined;
  if (!kept) return [];
  const first = kept.pass.length - kept.beside.length;
  return kept.beside.map((b, i) => ({ ...b, stretch: kept.pass[first + i] }));
}

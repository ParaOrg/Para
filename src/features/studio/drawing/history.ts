import type { LngLat, Segment } from '@/shared/utils/geo';

import type { Borrow } from './drawing-types';

/**
 * The drawing's undo history, pure: the drawing as it was before each edit, and before each
 * Undo. use-history.ts keeps one and writes a step's drawing back. A snapshot holds the very
 * arrays the edit replaced, and every edit writes new arrays (drawing-edits.ts), so a snapshot
 * costs two arrays of references: the points and segments in it are shared with the drawing and
 * with every other snapshot, never copied.
 */

/** The drawing as it was before one edit: everything Undo puts back. */
export interface Snapshot {
  points: LngLat[];
  segments: Segment[];
  /** Where a kept borrowed end begins (joinRef in use-drawing.ts), held by identity. */
  join: LngLat | null;
  /** The saved direction the drawing has taken part of, by Extend or by a join. */
  borrow: Borrow | null;
  /** The handle the last point, placed smooth, sends the stretch still to come. */
  pendingOut: { point: LngLat; out: LngLat } | null;
}

export interface History {
  /** The drawing before each edit, oldest first: Undo takes the last. */
  past: Snapshot[];
  /** The drawing before each Undo, oldest first: Redo takes the last. */
  future: Snapshot[];
}

/** Where a drawing begins, or a line is opened: nothing to undo, nothing to redo. */
export const NO_HISTORY: History = { past: [], future: [] };

/**
 * The most edits Undo goes back through. A snapshot of a 128-point route is two arrays of 128
 * references, about 2 KB, so the whole history stays under half a megabyte.
 */
export const HISTORY_LIMIT = 200;

/** An edit made: `before` is what Undo puts back, and what was undone can no longer be redone. */
export function recorded(history: History, before: Snapshot): History {
  return { past: [...history.past, before].slice(-HISTORY_LIMIT), future: [] };
}

/** A step through the history: the history after it, and the drawing to write back. */
export interface Step {
  history: History;
  restore: Snapshot;
}

/** Undo from the drawing `now`: the last edit's `before`, `now` kept for Redo; null with none. */
export function undone(history: History, now: Snapshot): Step | null {
  const restore = history.past.at(-1);
  if (!restore) return null;
  return {
    history: { past: history.past.slice(0, -1), future: [...history.future, now] },
    restore,
  };
}

/** Redo from the drawing `now`: the last Undo's `now`, this one kept for Undo; null with none. */
export function redone(history: History, now: Snapshot): Step | null {
  const restore = history.future.at(-1);
  if (!restore) return null;
  return {
    history: { past: [...history.past, now], future: history.future.slice(0, -1) },
    restore,
  };
}

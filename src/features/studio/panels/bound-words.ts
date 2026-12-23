import type { Bound } from '@/features/routes/geo/box-bound';
import { directionEnds, isLoop, type DirectionRow } from '@/features/routes/model/routes';

import { MODES } from './mode-labels';

/** What the control of a box's bound says of the bound chosen (Figma 5422:3363), pure. */

/** A direction as its lists say it: "Jeepney · Lagro to Philcoa"; an ikot, which has no ends, by its name. */
export function directionWords(v: DirectionRow): string {
  const mode = MODES.find((m) => m.value === v.route.mode)?.label ?? v.route.mode;
  const { from, to } = directionEnds(v);
  return `${mode} · ${isLoop(v) ? from : `${from} to ${to}`}`;
}

export const skippedWords = (count: number): string => `Skipped, going the other way · ${count}`;

/** The directions with no stop left at the place; `place` is blank until the box is named. */
export function lostWords(count: number, place: string): string {
  const directions = count === 1 ? '1 direction' : `${count} directions`;
  return `${directions} will no longer stop at ${place.trim() || 'this hintuan'}.`;
}

export const unusedWords = (bound: Bound): string => `No saved route goes ${bound} past this box.`;

export const unclearWords = (v: DirectionRow): string =>
  `Kept: ${directionWords(v)}. The road runs across this bound, so the way is unclear.`;

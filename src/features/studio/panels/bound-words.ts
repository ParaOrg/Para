import type { Bound } from '@/features/routes/geo/box-bound';
import { directionEnds, isLoop, type DirectionRow } from '@/features/routes/model/routes';
import { directionRowName } from '@/features/routes/model/row-name';

import { MODES } from './mode-labels';
import type { BoundPreview } from '../data/bound-preview';

/** What the control of a box's bound says of the bound chosen (Figma 5422:3363), pure. */

export const BOUND_HEADING = 'Which way it serves';
export const BOUND_HINT = 'Lines going the other way skip this box.';

/**
 * A direction as its lists say it: "Jeepney · Lagro to Philcoa", with its route's via where it has
 * one, so two between the same places read apart; an ikot, which has no ends, by its name.
 */
export function directionWords(v: DirectionRow): string {
  const mode = MODES.find((m) => m.value === v.route.mode)?.label ?? v.route.mode;
  const { from } = directionEnds(v);
  return `${mode} · ${isLoop(v) ? from : `${from} to ${directionRowName(v)}`}`;
}

export const skippedWords = (count: number): string => `Skipped, going the other way · ${count}`;

/** The directions with no stop at the place; `place` is blank until the box is named. */
export function lostWords(count: number, place: string): string {
  const directions = count === 1 ? "1 direction doesn't" : `${count} directions don't`;
  return `With this bound, ${directions} stop at ${place.trim() || 'this hintuan'}.`;
}

export const unusedWords = (bound: Bound): string => `No saved route goes ${bound} past this box.`;

/** The directions that stop because their way is unclear, listed under it. */
export const unclearWords = (count: number): string =>
  count === 1
    ? 'Which way this one goes past this box is unclear, so it still stops.'
    : 'Which way these go past this box is unclear, so they still stop.';

/** The directions that stop because the box is their own start or end, listed under it. */
export const ownEndWords = (count: number): string =>
  count === 1
    ? 'This one starts or ends here, so it still stops.'
    : 'These start or end here, so they still stop.';

/**
 * The same news for a screen reader, in counts alone: no name an editor is typing, so it is read
 * again only when what the bound does has changed.
 */
export function boundStatus(bound: Bound | null, preview: BoundPreview | null): string {
  if (!bound || !preview) return '';
  if (preview.isUnused && preview.skipped.length === 0) return unusedWords(bound);
  const { skipped, lost, unclear, ownEnds } = preview;
  return [
    `${skipped.length} skipped`,
    lost.length > 0 && `${lost.length} with no stop here`,
    unclear.length > 0 && `${unclear.length} unclear`,
    ownEnds.length > 0 && `${ownEnds.length} starting or ending here`,
    preview.isUnused && unusedWords(bound),
  ]
    .filter(Boolean)
    .join(' · ');
}

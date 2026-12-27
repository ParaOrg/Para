import type { PointFacts } from './point-rows';
import type { Drawing } from './use-drawing';

/**
 * What the cards of the selected points say (the studio's Figma, D3 and D4): pure, so
 * tests/unit/point-card-test.mjs can hold it.
 */

/** This many points that don't stand side by side are still named one by one. */
const MAX_NAMED = 5;

/** "Aurora Boulevard · after 3.2 km"; the first point is after nothing. */
export function pointDetail({ name, metres, distance }: PointFacts): string {
  return metres > 0 ? `${name} · after ${distance}` : name;
}

/** The stretches between points selected side by side, by their gaps. */
export function gapsBetween(selected: readonly number[]): number[] {
  return selected.filter((index, i) => selected[i + 1] === index + 1);
}

/**
 * Which points are selected, by their numbers in the jeeps' order: "Points 3 to 5", or, when they
 * don't stand side by side, "Points 2, 4 and 7".
 */
export function selectionDetail(numbers: readonly number[]): string {
  const sorted = [...numbers].sort((a, b) => a - b);
  const [first, last] = [sorted[0], sorted[sorted.length - 1]];
  if (last - first === sorted.length - 1) return `Points ${first} to ${last}`;
  if (sorted.length > MAX_NAMED) return `Between points ${first} and ${last}`;
  return `Points ${sorted.slice(0, -1).join(', ')} and ${last}`;
}

export type StretchMode = 'snapped' | 'freehand';

/** How all the stretches `gaps` run; null when some follow the streets and some don't. */
export function sharedMode(
  segments: Drawing['segments'],
  gaps: readonly number[],
): StretchMode | null {
  const modes = new Set(gaps.map((gap) => segments.at(gap)?.snap ?? 'snapped'));
  const [mode] = modes;
  return modes.size === 1 ? mode : null;
}

import { MODE_LABEL } from './route-modes';
import { hotspotLabel } from '../model/hotspots';
import type { OneRideOption } from '../model/one-ride-options';
import { railBound } from '../model/rail-codes';
import { directionEnds, isLineMode, isLoop, isRail, type Direction } from '../model/routes';
import { vehicleOf } from '../model/vehicles';
import { roundedWalkM } from '../model/walk-words';

/*
 * What a row of Go here's list says (Figma GoHereOption, 5386:2713): three lines, no ride length.
 */

/** Which way the direction goes: "Cubao to Divisoria", "Westbound to Recto", a loop's own name. */
function wayWords(direction: Direction): string {
  const { from, to } = directionEnds(direction);
  if (isLoop(direction)) return from;
  return `${railBound(direction) ?? from} to ${to}`;
}

/**
 * "Jeep · Cubao to Divisoria"; a train by its line, "LRT-2 · Westbound to Recto". Where another way
 * in the list reads the same (`isViaSaid`), what its route goes via too, when Para has it.
 */
export function optionTitle(direction: Direction, isViaSaid = false): string {
  const vehicle = vehicleOf(direction);
  const via = isViaSaid ? direction.route.via?.trim() : null;
  const way = via ? `${wayWords(direction)} via ${via}` : wayWords(direction);
  if (!vehicle) return way;
  return `${isRail(direction.route.mode) ? vehicle : MODE_LABEL[vehicle]} · ${way}`;
}

/** The titles more than one of these ways has. */
export function titlesAlike(options: readonly OneRideOption[]): ReadonlySet<string> {
  const titles = options.map(({ direction }) => optionTitle(direction));
  return new Set(titles.filter((title, i) => titles.indexOf(title) !== i));
}

/**
 * What a plan (the `count`th) says aloud: every other one ends in a space, as a live region whose
 * text stays the same is not read out.
 */
export const saidOfPlan = (words: string, count: number): string =>
  `${words}${count % 2 === 1 ? '\u00a0' : ''}`;

/** The rows shown before "More ways": the best, as they are ranked. */
const FIRST_SHOWN = 5;

/** The ways on show, and how many "More ways" would add: 0 once all are, or with no more. */
export function waysShown(
  options: readonly OneRideOption[],
  isAllShown: boolean,
): { shown: readonly OneRideOption[]; moreCount: number } {
  const shown = isAllShown ? options : options.slice(0, FIRST_SHOWN);
  return { shown, moreCount: options.length - shown.length };
}

/** A road route's signboard, in words: null for one Para has no text for, and for a train or the ferry. */
export function signboardWords({ route }: Direction): string | null {
  const signboard = isLineMode(route.mode) ? null : route.signboard?.trim();
  return signboard ? `Signboard: ${signboard}` : null;
}

/**
 * What to look for: a road route's signboard, null when Para has no text for it. What rides a line
 * of its own stops only at its stations, so it says which two instead.
 */
export function optionLookFor({ direction, boardAt, getOffAt }: OneRideOption): string | null {
  if (isLineMode(direction.route.mode)) {
    return `Board at ${hotspotLabel(boardAt)}, get off at ${hotspotLabel(getOffAt)}`;
  }
  return signboardWords(direction);
}

/** "Walk 180 m to board · 90 m from your stop", straight-line metres to the nearest 10. */
export function optionWalk({
  walkToBoardM,
  walkFromStopM,
}: Pick<OneRideOption, 'walkToBoardM' | 'walkFromStopM'>): string {
  return `Walk ${roundedWalkM(walkToBoardM)} m to board · ${roundedWalkM(walkFromStopM)} m from your stop`;
}

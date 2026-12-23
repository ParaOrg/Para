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

/** "Jeep · Cubao to Divisoria"; a train by its line, "LRT-2 · Westbound to Recto". */
export function optionTitle(direction: Direction): string {
  const vehicle = vehicleOf(direction);
  const way = wayWords(direction);
  if (!vehicle) return way;
  return `${isRail(direction.route.mode) ? vehicle : MODE_LABEL[vehicle]} · ${way}`;
}

/**
 * What to look for: a road route's signboard, null when Para has no text for it. What rides a line
 * of its own stops only at its stations, so it says which two instead.
 */
export function optionLookFor({ direction, boardAt, getOffAt }: OneRideOption): string | null {
  if (isLineMode(direction.route.mode)) {
    return `Board at ${hotspotLabel(boardAt)}, get off at ${hotspotLabel(getOffAt)}`;
  }
  const signboard = direction.route.signboard?.trim();
  return signboard ? `Signboard: ${signboard}` : null;
}

/** "Walk 180 m to board · 90 m from your stop", straight-line metres to the nearest 10. */
export function optionWalk({
  walkToBoardM,
  walkFromStopM,
}: Pick<OneRideOption, 'walkToBoardM' | 'walkFromStopM'>): string {
  return `Walk ${roundedWalkM(walkToBoardM)} m to board · ${roundedWalkM(walkFromStopM)} m from your stop`;
}

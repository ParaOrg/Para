import type { Bound } from '@/features/routes/geo/box-bound';

import { TOO_FAR_M, type FromMiddle } from './entry-point-checks';
import { MOST_ENTRY_POINTS, type EntryPointBound } from './station-entry-points';

/** What the studio says of a station's entry points (the studio's Figma, G4), pure. */

export const ENTRY_POINTS_HEADING = 'Entry points';
/** Said of a station that has none to give, in its list's place. */
export const NO_ENTRY_POINTS_HERE = 'Entry points are for LRT, MRT-3 and ferry stations for now.';
export const ENTRY_POINTS_HINT = 'Where people go in, and the way each entrance serves.';
export const NO_ENTRY_POINTS = 'No entry points yet. Without one, the map shows only the station.';
/** Why Add is off. */
export const NO_MORE = `A station can have at most ${MOST_ENTRY_POINTS} entry points.`;
export const PLACING_KEYS = 'Tap the map to place it. Esc cancels.';
/** The same under a finger, which has no Esc: Cancel stands below it. */
export const PLACING_TOUCH = 'Tap the map to place it.';
export const MOVE_HINT = 'Drag to move';
/** While the sign itself has the focus, the only place its keys work. */
export const MOVE_HINT_KEYS = `${MOVE_HINT} · arrow keys 1 m, with Shift 10 m · Delete removes it`;
/** The same, on each entry point's button, for a screen reader. */
export const MOVE_KEYS = 'Arrow keys move it 1 m, with Shift 10 m. Delete removes it.';

/** The bound as its choice reads, and the start of the entry point's name. */
export const boundWord = (bound: EntryPointBound): string =>
  bound === 'Both' ? 'Both ways' : bound;

export const placeWords = ({ metres, way }: FromMiddle): string =>
  metres === 0 ? 'At the middle' : `${metres} m ${way} of the middle`;

/** Where it stands, within a sentence. */
const whereWords = (from: FromMiddle): string =>
  from.metres === 0 ? 'at the middle' : placeWords(from);

/** An entry point in full, as its button on the map is named and a move is said. */
export const entryPointName = (bound: EntryPointBound, from: FromMiddle): string =>
  `${boundWord(bound)} entry point, ${whereWords(from)}`;

/** The choice of a row's bound, told from the next row's. */
export const wayWords = (from: FromMiddle): string => `Way it serves, ${whereWords(from)}`;

/** A drag, as it goes: from how far to how far. */
export const dragWords = (from: FromMiddle, to: FromMiddle): string =>
  `${from.metres} m to ${to.metres} m`;

export const farWords = (metres: number): string =>
  `${metres} m from the station box. Check it is the right entrance.`;

export function nearWords(bound: EntryPointBound, metres: number): string {
  const where = metres === 0 ? 'at the same spot' : `${metres} m away`;
  return bound === 'Both'
    ? `Another entry point for both ways is ${where}. Delete one.`
    : `Another ${bound} entry point is ${where}. Delete one, or set one to Both ways.`;
}

const HEADING: Record<Bound, string> = {
  Northbound: 'north',
  Southbound: 'south',
  Eastbound: 'east',
  Westbound: 'west',
};

export const missingWords = (bound: Bound): string =>
  `No entry point for ${bound}. People going ${HEADING[bound]} will see no entrance.`;

/** A spot not taken: one tapped for a new entry point, or one an entry point was moved to. */
export interface Refusal {
  kind: 'place' | 'move';
  metres: number;
}

export const refusalWords = ({ kind, metres }: Refusal): string =>
  `That spot is ${metres} m from the station. ${kind === 'place' ? 'Tap' : 'Keep it'} within ${TOO_FAR_M} m.`;

/** What to do then; under a finger there is no Esc. */
export const refusalNext = ({ kind }: Refusal, isFinger: boolean): string => {
  if (kind === 'move') return 'It stays where it was.';
  return isFinger ? 'Tap the map again, or cancel.' : 'Tap the map again, or press Esc.';
};

const counted = (count: number, noun: string): string =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Read out as the list changes: only the counts, the list itself being there to read. */
export function countWords(points: number, warnings: number): string {
  if (points === 0) return 'No entry points';
  const said = counted(points, 'entry point');
  return warnings === 0 ? said : `${said}, ${counted(warnings, 'warning')}`;
}

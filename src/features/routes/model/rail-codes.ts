import { carouselStationIndex, isBusway } from './busway';
import type { Direction } from './direction-schema';
import { stationIndex } from './rail-fares';
import { directionEnds, railLineOf, type RailLine } from './routes';
import type { Bound } from '../geo/box-bound';

export type { Bound } from '../geo/box-bound';

/**
 * The station codes the signs carry, "Quezon Avenue YL02": a two-letter line
 * prefix and two digits, in a pill of the line's colour beside the station's
 * name. From the owner's research (Figma, the Research page's "Research:
 * train and ferry lines", 4029:4059) and Wikipedia's Template:Manila MRT
 * station code. GL is the Green Line, LRT-1; PL the Purple Line, LRT-2; YL
 * the Yellow Line, MRT-3. The ferry has no codes, and PRFS is no RailLine, so
 * it never asks here.
 *
 * The digits are the station's place in its line, counted from the north
 * or west end, and the tables in rail-fares know every station by its map
 * name and the operators' names. LRT-2's and MRT-3's tables run that way,
 * so a code is the index plus one: Recto PL01 to Antipolo PL13, North
 * Avenue YL01 to Taft Avenue YL13. LRT-1's runs the other way, Dr. Santos
 * first as LRMC's matrix has it, so its code counts down from the south
 * end: Dr. Santos GL26, EDSA GL20, Monumento GL04, Fernando Poe Jr. GL02.
 * GL01 is reserved for the North Triangle common station, not open.
 * Wikipedia's own pages disagree on whether Fernando Poe Jr. is GL01 or
 * GL02 (and Balintawak GL02 or GL03); the owner's table, FPJ GL02, wins.
 */

const PREFIX: Record<RailLine, string> = { 'LRT-1': 'GL', 'LRT-2': 'PL', 'MRT-3': 'YL' };

/** Dr. Santos's number, LRT-1's south end, from which the codes count down as the table counts up. */
const LRT1_SOUTH_END = 26;

/** A station's number, its code's digits, counted from the north or west end; null when the line's table has no such station. */
export function stationNumber(line: RailLine, name: string): number | null {
  const index = stationIndex(line, name);
  if (index < 0) return null;
  return line === 'LRT-1' ? LRT1_SOUTH_END - index : index + 1;
}

/** A station's code, `GL02`, by any of its names; null when the line's table has no such station. */
export function stationCode(line: RailLine, name: string): string | null {
  const number = stationNumber(line, name);
  return number === null ? null : `${PREFIX[line]}${String(number).padStart(2, '0')}`;
}

/**
 * A line's two bounds: toward its lower numbers (the north or west end) and
 * toward its higher ones. LRT-1 and MRT-3 run north–south; LRT-2 runs
 * east–west, as LRTA calls its trains (the owner confirmed LRT-2's words).
 */
const BOUNDS: Record<RailLine, { towardLower: Bound; towardHigher: Bound }> = {
  'LRT-1': { towardLower: 'Northbound', towardHigher: 'Southbound' },
  'LRT-2': { towardLower: 'Westbound', towardHigher: 'Eastbound' },
  'MRT-3': { towardLower: 'Northbound', towardHigher: 'Southbound' },
};

/**
 * A train's or the EDSA Carousel's direction's bound, from its two ends' places on the line: North
 * Avenue YL01 → Taft Avenue YL13 is Southbound, Monumento → PITX too. Null for any other
 * direction, or an end the line's table does not know.
 */
export function railBound(v: Direction): Bound | null {
  if (isBusway(v.route?.mode)) {
    const { from, to } = directionEnds(v);
    const [start, end] = [carouselStationIndex(from), carouselStationIndex(to)];
    if (start < 0 || end < 0 || start === end) return null;
    return end > start ? 'Southbound' : 'Northbound';
  }
  const line = railLineOf(v);
  if (!line) return null;
  const { from, to } = directionEnds(v);
  const [start, end] = [stationNumber(line, from), stationNumber(line, to)];
  if (start === null || end === null || start === end) return null;
  return end > start ? BOUNDS[line].towardHigher : BOUNDS[line].towardLower;
}

/** A line's two bounds, toward its lower numbers first. */
export function lineBounds(line: RailLine): Bound[] {
  return [BOUNDS[line].towardLower, BOUNDS[line].towardHigher];
}

/** The bound the other way round: Northbound's is Southbound, Eastbound's Westbound. */
const OTHER_BOUND = {
  Northbound: 'Southbound',
  Southbound: 'Northbound',
  Eastbound: 'Westbound',
  Westbound: 'Eastbound',
} as const satisfies Record<Bound, Bound>;

/** The bound a train runs the other way round on its line. */
export function otherBound(bound: Bound): Bound {
  return OTHER_BOUND[bound];
}

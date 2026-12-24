/**
 * A part taken of a line, by the metres along it where it starts and ends, and how its two ends
 * move: never past the line, and never nearer each other than the shortest part allows.
 */
export interface PartRange {
  fromM: number;
  toM: number;
}

export type PartEnd = 'from' | 'to';

/** What one arrow key moves an end by, and what a drag rests on, in metres. */
export const STEP_M = 50;
/** Page Up and Page Down, for a long line. */
const PAGE_M = 500;
/** The shortest part worth drawing a route from, in metres. */
export const MIN_PART_M = 200;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/** Whether a line this long has a part to take at all. */
export const canTakePart = (totalM: number): boolean => totalM >= MIN_PART_M;

export const partMetres = ({ fromM, toM }: PartRange): number => toM - fromM;

/** How far one end may go while the other stays, as [least, most]. */
export const endLimits = (part: PartRange, end: PartEnd, totalM: number): [number, number] =>
  end === 'from' ? [0, part.toM - MIN_PART_M] : [part.fromM + MIN_PART_M, totalM];

/** The part with one end moved to `metres`, or as near it as the end may go. */
export function withEnd(part: PartRange, end: PartEnd, metres: number, totalM: number): PartRange {
  const at = clamp(metres, ...endLimits(part, end, totalM));
  return end === 'from' ? { ...part, fromM: at } : { ...part, toM: at };
}

/** Where a drag rests: on the nearest step, or on the line's own end once it is the nearer. */
export function onStep(metres: number, totalM: number): number {
  const step = Math.round(metres / STEP_M) * STEP_M;
  return Math.abs(totalM - metres) < Math.abs(step - metres) ? totalM : step;
}

/** Where a key takes an end that stands at `metres`, as a slider's keys do; null for another key. */
export function metresAfterKey(key: string, metres: number, totalM: number): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return metres + STEP_M;
    case 'ArrowLeft':
    case 'ArrowDown':
      return metres - STEP_M;
    case 'PageUp':
      return metres + PAGE_M;
    case 'PageDown':
      return metres - PAGE_M;
    case 'Home':
      return 0;
    case 'End':
      return totalM;
    default:
      return null;
  }
}

/** Whether something at `metres` along the line is in the part, its two ends included. */
export const isInPart = (metres: number, { fromM, toM }: PartRange): boolean =>
  metres >= fromM && metres <= toM;

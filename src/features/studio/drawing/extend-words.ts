import { formatDistance } from './toolbar-text';

/** What a click does while Extend has a spot to pick on a saved line. */
export function pickHint(spot: { metres: number } | null, isFinger: boolean): string {
  const tap = isFinger ? 'Tap' : 'Click';
  return spot
    ? `${formatDistance(spot.metres)} along the line. ${tap} again to move the spot.`
    : `${tap} the line where the new route leaves it.`;
}

/** The direction being extended: where it runs from and to, and whether its stored line runs the other way. */
export interface ExtendEnds {
  from: string;
  to: string;
  backwards: boolean;
  /** How long its line is, and what runs it. */
  metres: number;
  mode: string;
}

/** One of Extend's keep buttons: the part of the stored line it keeps, and what it says. */
export interface KeepOption {
  part: 'start' | 'end';
  label: string;
  hint: string;
}

/**
 * Extend's two keep buttons. They speak in travel order; `part` is the
 * stored line's order, swapped when it runs the other way round.
 */
export function keepOptions(ends: ExtendEnds | null): KeepOption[] {
  const from = ends?.from ?? 'the start';
  const to = ends?.to ?? 'the end';
  const options: KeepOption[] = [
    { part: 'start', label: `Keep ${from} to here`, hint: 'The new route carries on from here' },
    { part: 'end', label: `Keep here to ${to}`, hint: 'The new route joins here' },
  ];
  return options.map((o) =>
    ends?.backwards ? { ...o, part: o.part === 'start' ? 'end' : 'start' } : o,
  );
}

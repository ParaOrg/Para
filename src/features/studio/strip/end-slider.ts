import { endLimits, type PartEnd, type PartRange } from './part-range';

const NAMES: Record<PartEnd, string> = { from: 'Start of the part', to: 'End of the part' };

interface EndSlider {
  part: PartRange;
  end: PartEnd;
  totalM: number;
  /** How far along an end is, in words. */
  wordsOf: (metres: number) => string;
  /** Where this one is, for a part held in two places at once: "on the map". */
  where: string;
  /** It may not be moved now. */
  isLocked: boolean;
}

/** What makes an end's handle a slider: its name, how far it is and how far it may go. */
export function endSlider({ part, end, totalM, wordsOf, where, isLocked }: EndSlider) {
  const metres = end === 'from' ? part.fromM : part.toM;
  const [least, most] = endLimits(part, end, totalM);
  return {
    role: 'slider',
    tabIndex: 0,
    'aria-label': `${NAMES[end]}, ${where}`,
    'aria-orientation': 'horizontal',
    'aria-disabled': isLocked || undefined,
    'aria-valuemin': Math.round(least),
    'aria-valuemax': Math.round(most),
    'aria-valuenow': Math.round(metres),
    'aria-valuetext': wordsOf(metres),
  } as const;
}

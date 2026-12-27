import type { Segment } from '@/shared/utils/geo';

import { stretchMetres } from './point-places';

/**
 * How a drawn line runs: how much of it follows the streets, as the router gave it, and how much
 * is drawn by hand, Draw's stretches and those the router refused.
 */
export interface LineRuns {
  streetsM: number;
  byHandM: number;
  /** Whole percents that add up to 100; a part that is there at all is never 0. */
  streetsPercent: number;
  byHandPercent: number;
}

export function lineRuns(segments: readonly (Segment | undefined)[]): LineRuns {
  const metres = stretchMetres(segments);
  const byHandM = metres.reduce(
    (sum, m, i) => (segments[i]?.snap === 'freehand' ? sum + m : sum),
    0,
  );
  const totalM = metres.reduce((sum, m) => sum + m, 0);
  const streetsM = totalM - byHandM;
  if (totalM === 0) return { streetsM: 0, byHandM: 0, streetsPercent: 0, byHandPercent: 0 };
  const byHandPercent = percentOf(byHandM, totalM);
  return { streetsM, byHandM, streetsPercent: 100 - byHandPercent, byHandPercent };
}

/** A part as a whole percent: 0 and 100 only when it is none or all of it. */
function percentOf(part: number, whole: number): number {
  if (part <= 0) return 0;
  if (part >= whole) return 100;
  return Math.min(99, Math.max(1, Math.round((part / whole) * 100)));
}

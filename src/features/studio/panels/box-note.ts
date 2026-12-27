import { isRailLine } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { CROSSED_BOX } from './hotspot-checks';
import { ringCrossesItself } from '../data/hotspot-ring';

/** A box has three corners at the least (whyCannotSave). */
const FEWEST_CORNERS = 3;

interface BoxNote {
  tone: 'info' | 'problem';
  text: string;
}

/** What a hotspot's first step says of its box so far: what to do next, or what is wrong with it. */
export function boxNote(ring: readonly LngLat[], isFinger: boolean): BoxNote {
  if (ring.length === 0)
    return { tone: 'info', text: `${isFinger ? 'Tap' : 'Click'} where the first corner goes.` };
  return (
    boxProblem(ring) ?? {
      tone: 'info',
      text: 'Go round the box, one corner after another. Drag a corner to move it.',
    }
  );
}

/** What is wrong with a box already begun: too few corners, or two sides that cross; null when nothing is. */
export function boxProblem(ring: readonly LngLat[]): BoxNote | null {
  if (ring.length < FEWEST_CORNERS)
    return { tone: 'problem', text: `Add at least ${FEWEST_CORNERS} corners.` };
  return ringCrossesItself([...ring]) ? { tone: 'problem', text: CROSSED_BOX } : null;
}

/** What a train's or ferry's station is, in its corners' place; null for any other box. */
export function stationWords(line: string | null): string | null {
  if (line === 'PRFS') return 'Ferry station';
  return isRailLine(line) ? `${line} station` : null;
}

export const cornersWords = (count: number): string =>
  `${count} ${count === 1 ? 'corner' : 'corners'}`;

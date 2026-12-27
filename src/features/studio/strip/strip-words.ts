import { CLEAR_PX, clamp, meet, pxAt, widthOf, type Span } from './strip-layout';

interface Stretch {
  key: string;
  from: number;
  to: number;
  label: string;
  short: string;
}

export interface LabelSpot {
  /** The label's middle, in pixels from the strip's left edge. */
  middle: number;
  words: string;
}

/**
 * Each stretch's label over the line, at the stretch's own middle: whole, or cut to its length of
 * time where the whole would not fit, or none where that has no room either.
 */
export function labelSpots(
  stretches: readonly Stretch[],
  widthPx: number,
): ReadonlyMap<string, LabelSpot> {
  const spots = new Map<string, LabelSpot>();
  const taken: Span[] = [];
  for (const { key, from, to, label, short } of stretches) {
    const [start, end] = [pxAt(from, widthPx), pxAt(to, widthPx)];
    const middle = (start + end) / 2;
    for (const words of [label, short]) {
      const half = widthOf(words) / 2;
      const span = { from: middle - half, to: middle + half };
      if (words === '' || span.from < start || span.to > end) continue;
      if (taken.some((other) => meet(span, other))) continue;
      taken.push(span);
      spots.set(key, { middle, words });
      break;
    }
  }
  return spots;
}

/** The room an end's words take either side of it. */
const END_WORDS_HALF_PX = 26;

/** The middles of the words over a part's two ends, side by side where the ends are too near. */
export function endSpots(from: number, to: number, widthPx: number): { from: number; to: number } {
  const half = END_WORDS_HALF_PX;
  if (to - from >= 2 * half)
    return { from: clamp(from, half, widthPx - half), to: clamp(to, half, widthPx - half) };
  const middle = clamp((from + to) / 2, 2 * half, widthPx - 2 * half);
  return { from: middle - half, to: middle + half };
}

/** Whole kilometres the scale may count in, for a line of any length. */
const STEPS_KM = [1, 2, 5, 10, 20, 50, 100] as const;
/** From one distance to the next, at the least. */
const STEP_PX = 72;
/** The room the line's own two ends' words take, from the strip's edge. */
const LINE_WORDS_PX = 48;

/** The kilometres said along the line under it, between its two ends' own, each clear of the rest. */
export function scaleTicks(totalM: number, widthPx: number): { metres: number; left: number }[] {
  const perKm = (pxAt(1, widthPx) - pxAt(0, widthPx)) / (totalM / 1000);
  const stepKm = STEPS_KM.find((km) => km * perKm >= STEP_PX);
  if (stepKm === undefined) return [];
  const ticks: { metres: number; left: number }[] = [];
  for (let metres = stepKm * 1000; metres < totalM; metres += stepKm * 1000) {
    const left = pxAt(metres / totalM, widthPx);
    const span = { from: left - END_WORDS_HALF_PX, to: left + END_WORDS_HALF_PX };
    const isClear =
      span.from >= LINE_WORDS_PX + CLEAR_PX && span.to <= widthPx - LINE_WORDS_PX - CLEAR_PX;
    if (isClear) ticks.push({ metres, left });
  }
  return ticks;
}

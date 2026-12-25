import { CLEAR_PX, clamp, meet, pxAt, widthOf, type PillSpot, type Span } from './strip-layout';

interface Stretch {
  key: string;
  from: number;
  to: number;
  label: string;
}

/**
 * The middle of each stretch's label, over the line between the pills: at the stretch's own middle,
 * or as near it as is clear. A stretch too short for its label, or with no room left, has none.
 */
export function labelSpots(
  stretches: readonly Stretch[],
  pills: ReadonlyMap<string, PillSpot>,
  widthPx: number,
): ReadonlyMap<string, number> {
  const spots = new Map<string, number>();
  const taken: Span[] = [...pills.values()].map(({ left, width }) => ({
    from: left,
    to: left + width,
  }));
  for (const { key, from, to, label } of stretches) {
    const half = widthOf(label) / 2;
    const [least, most] = [pxAt(from, widthPx) + half, pxAt(to, widthPx) - half];
    if (least > most) continue;
    const middle = (least + most) / 2;
    // Beside each thing already there is where a label moved off its middle comes to rest.
    const beside = taken.flatMap((other) => [
      other.from - CLEAR_PX - half,
      other.to + CLEAR_PX + half,
    ]);
    const spot = [middle, ...beside]
      .filter((at) => at >= least && at <= most)
      .filter((at) => !taken.some((other) => meet({ from: at - half, to: at + half }, other)))
      .sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
    if (spot === undefined) continue;
    taken.push({ from: spot - half, to: spot + half });
    spots.set(key, spot);
  }
  return spots;
}

/** The room an end's words take either side of it. */
const END_WORDS_HALF_PX = 26;
/** The room the line's own two ends' words take, from the strip's edge. */
const LINE_WORDS_PX = 48;

interface ScaleSpots {
  /** The middles of the words under a part's two ends, side by side where the ends are too near. */
  from: number;
  to: number;
  /** Whether the line's own start and end are said too, clear of the part's. */
  hasStart: boolean;
  hasEnd: boolean;
}

/** Where the distances under a part stand, for its two ends `from` and `to` pixels in. */
export function scaleSpots(from: number, to: number, widthPx: number): ScaleSpots {
  const half = END_WORDS_HALF_PX;
  const middle = clamp((from + to) / 2, 2 * half, widthPx - 2 * half);
  const isNear = to - from < 2 * half;
  const spots = isNear
    ? { from: middle - half, to: middle + half }
    : { from: clamp(from, half, widthPx - half), to: clamp(to, half, widthPx - half) };
  return {
    ...spots,
    hasStart: spots.from - half >= LINE_WORDS_PX,
    hasEnd: spots.to + half <= widthPx - LINE_WORDS_PX,
  };
}

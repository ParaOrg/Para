import { bboxOf, bboxesOverlap, haversine, type BBox, type LngLat } from '@/shared/utils/geo';

/*
 * What a walk along a line asks of it again and again, worked out once per
 * line: how far along it each point is, and its points in runs with a box
 * around each. A lit direction is walked once for every box near its line
 * (pass-runs.ts, beside.ts, pass.ts); on a long line most of those walks
 * spent their time on parts of the line nowhere near the box, and measured
 * the whole line again for each box.
 *
 * Kept by the line's array, as lineBounds keeps its box: a loaded
 * direction's line is one array for as long as it is loaded, and a line is
 * never changed in place, so what is kept stays true.
 */

/** How many segments a run holds: short enough to skip most of a long line, long enough to be few. */
const RUN_SEGMENTS = 16;

/** A run of the line: its points `first` to `last` (the segments ending at first + 1 … last), and the box around them. */
export interface LineRun {
  first: number;
  last: number;
  box: BBox;
}

const runsKept = new WeakMap<readonly LngLat[], readonly LineRun[]>();
const metresKept = new WeakMap<readonly LngLat[], readonly number[]>();

/** The line's segments in runs of RUN_SEGMENTS, in order, each with the box around its points. */
export function lineRuns(line: readonly LngLat[]): readonly LineRun[] {
  let runs = runsKept.get(line);
  if (!runs) {
    const made: LineRun[] = [];
    for (let first = 0; first < line.length - 1; first += RUN_SEGMENTS) {
      const last = Math.min(first + RUN_SEGMENTS, line.length - 1);
      made.push({ first, last, box: bboxOf(line.slice(first, last + 1)) });
    }
    runs = made;
    runsKept.set(line, runs);
  }
  return runs;
}

/**
 * The run whose segments start at point `first`, when no point of it and no
 * segment of it reaches `box`: a walk at point `first` may go straight on to
 * the run's last point. Undefined when the run may reach the box, or when no
 * run starts at `first`.
 */
export function runClearOf(line: readonly LngLat[], first: number, box: BBox): LineRun | undefined {
  if (first % RUN_SEGMENTS !== 0) return undefined;
  const run = lineRuns(line)[first / RUN_SEGMENTS];
  return run && !bboxesOverlap(run.box, box) ? run : undefined;
}

/** Whether any segment of the line may reach `box`: false only when none can. */
export function lineMayReach(line: readonly LngLat[], box: BBox): boolean {
  return lineRuns(line).some((run) => bboxesOverlap(run.box, box));
}

/** Metres along the line at each of its points, as metresOf (passes-along.ts) measures them. */
export function lineMetres(line: readonly LngLat[]): readonly number[] {
  let along = metresKept.get(line);
  if (!along) {
    const made = [0];
    for (let i = 1; i < line.length; i++) made.push(made[i - 1] + haversine(line[i - 1], line[i]));
    along = made;
    metresKept.set(line, along);
  }
  return along;
}

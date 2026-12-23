import { haversine, type LngLat } from '@/shared/utils/geo';

import { lineMetres } from './line-index';
import { pointAlong } from './passes-along';

/*
 * Whether a line goes a box's way as it passes (ADR 0021): a box may say its
 * bound, and a direction going the other way does not stop there. The line's
 * way is measured only along the box's own axis, north against south or east
 * against west, so a road running east-north-east is still northbound to a
 * Northbound box.
 */

/** A way of travel, as riders and the train operators say it: a train's (railBound), or the one a box serves. */
export type Bound = 'Northbound' | 'Southbound' | 'Eastbound' | 'Westbound';

/** Which way the line goes past a box: the box's own way, the other way, or neither for sure. */
export type WayPast = 'its-way' | 'other-way' | 'unclear';

/**
 * How the line is ridden: `sense`, 1 as drawn and -1 from its last point to
 * its first, null when nothing says; and whether it is a loop, which has no
 * way of its own from end to end.
 */
export interface Riding {
  sense: 1 | -1 | null;
  isLoop: boolean;
}

/** How much of the line, centred on the pass, its way is read over, in metres: the road at the box, then the road around it. */
const SPANS_M = [40, 120] as const;
/** How far apart along a pass its way is read, in metres. */
const STEP_M = 10;
/** A line nearer than this to square across the box's axis, in degrees, goes neither way for sure. */
const ACROSS_DEG = 15;
const LEAST_ALONG = Math.sin((ACROSS_DEG * Math.PI) / 180);

/** Each bound as a step east and a step north. */
const STEP: Record<Bound, readonly [number, number]> = {
  Northbound: [0, 1],
  Southbound: [0, -1],
  Eastbound: [1, 0],
  Westbound: [-1, 0],
};

/** The way from `a` to `b`, for a box of this bound. */
function wayFrom(a: LngLat, b: LngLat, bound: Bound): WayPast {
  const east = (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180);
  const north = b[1] - a[1];
  const [stepEast, stepNorth] = STEP[bound];
  const along = (east * stepEast + north * stepNorth) / (Math.hypot(east, north) || 1);
  if (Math.abs(along) <= LEAST_ALONG) return 'unclear';
  return along > 0 ? 'its-way' : 'other-way';
}

/**
 * Which way the line goes past a box of this bound on one `pass` of it, in
 * metres along the line as drawn. Its way, when it goes that way for 40 m
 * anywhere in the pass: a line may turn corners inside a long box, and leave
 * the box's way though it came another. Else the way of the road at the
 * pass's middle, then of more of that road, then, where the road runs square
 * across the bound (EDSA by Balintawak runs due east), of the whole line from
 * its start to its end. A line that turns back on itself there is ridden both
 * ways, so it is unclear at once. Unclear is for the caller to keep as a
 * stop: one stop too many is seen sooner than one missing.
 */
export function wayPast(
  line: readonly LngLat[],
  pass: { from: number; to: number },
  bound: Bound,
  { sense, isLoop }: Riding,
): WayPast {
  if (sense === null || line.length < 2) return 'unclear';
  const along = lineMetres(line);
  const lineM = along[along.length - 1];
  const way = (from: LngLat, to: LngLat) =>
    sense === 1 ? wayFrom(from, to, bound) : wayFrom(to, from, bound);
  /** The way over `span` metres round `middle`; null where the line turns back on itself. */
  const wayOver = (middle: number, span: number): WayPast | null => {
    // Moved along, not cut short, by a line's end: a box at the start is read on the road ahead of it.
    const from = Math.max(0, Math.min(middle - span / 2, lineM - span));
    const to = Math.min(lineM, from + span);
    const [a, b] = [pointAlong(line, along, from), pointAlong(line, along, to)];
    return haversine(a, b) < (to - from) / 2 ? null : way(a, b);
  };
  const [atBox] = SPANS_M;
  for (let m = pass.from + atBox / 2; m <= pass.to - atBox / 2; m += STEP_M)
    if (wayOver(m, atBox) === 'its-way') return 'its-way';
  for (const span of SPANS_M) {
    const here = wayOver((pass.from + pass.to) / 2, span);
    if (here !== 'unclear') return here ?? 'unclear';
  }
  return isLoop ? 'unclear' : way(line[0], line[line.length - 1]);
}

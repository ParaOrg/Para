import { bboxContains, haversine, type LngLat } from '@/shared/utils/geo';

import { lineMetres, runClearOf } from './line-index';
import { PASS_WITHIN_M, passBounds } from './pass';
import { distanceToRingM, type Ring } from './ring';

/*
 * The walk behind every stretch a line passes a box by (pass.ts's rule): the
 * green stretches, a ride's cut, the Start and End's boxes and the beside
 * reach all read it, with the metres it walked to each.
 */

/** One stretch of the line near the box: its points in travel order, and how far along the line it starts and ends. */
export interface PassRun {
  stretch: LngLat[];
  from: number;
  to: number;
}

/** A point the walk took: on the segment that ends at point `i`, `t` of the way along it (point 0, `i` 0). */
interface Sample {
  p: LngLat;
  i: number;
  t: number;
}

/**
 * The pieces of the line that pass this box: every stretch that is inside it
 * or within `withinM` of its edge, in travel order, each with the metres the
 * walk reached its ends at. The same rule as `passIndex`, so a box is painted
 * on a direction exactly when the timeline lists it, and where the line runs
 * beside a roadside box the paint is the part alongside. The metres are the
 * walk's own, so a line back down a road it came up is read on the way back.
 *
 * The line is walked a metre at a time near the box — a snapped road has a
 * vertex every 20–30 m, so the box edges fall between vertices — and left
 * alone everywhere else. Two points at least, so a stretch is a line.
 */
export function passRuns(
  line: readonly LngLat[],
  ring: Ring,
  withinM = PASS_WITHIN_M,
  stepM = 1,
): readonly PassRun[] {
  const key = `${withinM} ${stepM} ${ring.join(' ')}`;
  const kept = walked.get(line)?.get(key);
  if (kept) return kept;
  const runs = walk(line, ring, withinM, stepM);
  if (runs.length) walked.set(line, (walked.get(line) ?? new Map()).set(key, runs));
  return runs;
}

/**
 * Each line's walks, by box and reach: a route tap asks the same walk of its card's timeline, the
 * lit ride's cut and its end labels. Keyed on the line array, as ride.ts's turned-round copies are
 * (no line is changed in place, so a new line is a new key), and a box by its points, its ring
 * made afresh (hotspotRing). Only walks that found a pass: one past no box is cheap. Read-only.
 */
const walked = new WeakMap<readonly LngLat[], Map<string, readonly PassRun[]>>();
function walk(line: readonly LngLat[], ring: Ring, withinM: number, stepM: number): PassRun[] {
  if (ring.length < 3 || line.length < 2) return [];
  // Only segments near the box's bounds are worth sampling, and only a vertex
  // inside them is worth measuring: the ring distance is the cost here, and
  // on a big map almost every vertex of almost every line is nowhere near
  // this box (measured with no bounds check here or in the callers'
  // boxesReached: 1,000 directions and 500 hotspots took 142 s to open).
  const bounds = passBounds(ring, withinM, stepM);
  const [w, s, e, n] = bounds;
  const nearBox = (a: LngLat, b: LngLat) =>
    Math.max(a[0], b[0]) >= w &&
    Math.min(a[0], b[0]) <= e &&
    Math.max(a[1], b[1]) >= s &&
    Math.min(a[1], b[1]) <= n;
  const near = (p: LngLat) => bboxContains(bounds, p) && distanceToRingM(p, ring) <= withinM;

  const out: PassRun[] = [];
  // Metres along the line at each of its points, read only once a stretch is found.
  const at = ({ i, t }: Sample) => {
    if (!i) return 0;
    const along = lineMetres(line);
    return along[i - 1] + (along[i] - along[i - 1]) * t;
  };
  // The stretch being walked, and the last near sample between vertices, kept
  // so the stretch ends where the box does and not at the vertex before.
  // `last` is the sample before this one: a stretch that is one point — a
  // line that only comes near at a vertex, its end most often — is drawn from
  // the sample before it, or to the one after, a metre's stub. Were it
  // dropped, passIndex would list the hintuan, the map would paint nothing,
  // and rideCut would find no stretch to end the ride at.
  const st: {
    cur: Sample[] | null;
    pending: Sample | null;
    before: Sample | null;
    last: Sample | null;
  } = { cur: null, pending: null, before: null, last: null };
  const close = (after: Sample | null) => {
    if (!st.cur) return;
    if (st.pending) st.cur.push(st.pending);
    const [first] = st.cur;
    const run =
      st.cur.length > 1 ? st.cur : st.before ? [st.before, first] : [first, after ?? first];
    out.push({ stretch: run.map((x) => x.p), from: at(run[0]), to: at(run[run.length - 1]) });
    st.cur = null;
    st.pending = null;
  };
  const take = (x: Sample, isVertex: boolean) => {
    const before = st.last;
    st.last = x;
    if (!near(x.p)) return close(x);
    if (!st.cur) {
      st.cur = [x];
      st.before = before;
    } else if (isVertex) st.cur.push(x);
    st.pending = isVertex ? null : st.cur[0] === x ? null : x;
  };
  take({ p: line[0], i: 0, t: 0 }, true);
  for (let i = 1; i < line.length; i++) {
    // Between stretches, a run of the line nowhere near the box is passed over
    // whole: none of its points is near, so the walk would only have noted
    // the last of them.
    const clear = st.cur ? undefined : runClearOf(line, i - 1, bounds);
    if (clear) {
      st.last = { p: line[clear.last], i: clear.last, t: 1 };
      i = clear.last;
      continue;
    }
    const [a, b] = [line[i - 1], line[i]];
    if (nearBox(a, b)) {
      const steps = Math.max(1, Math.ceil(haversine(a, b) / stepM));
      for (let k = 1; k < steps; k++) {
        // The very points the walk took before it kept metres, to the last bit.
        const p: LngLat = [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps];
        take({ p, i, t: k / steps }, false);
      }
    }
    take({ p: b, i, t: 1 }, true);
  }
  close(null);
  return out;
}

/** The stretches of passRuns, without their metres: what the map paints. */
export function passStretches(
  line: readonly LngLat[],
  ring: Ring,
  withinM = PASS_WITHIN_M,
  stepM = 1,
): LngLat[][] {
  return passRuns(line, ring, withinM, stepM).map((r) => r.stretch);
}

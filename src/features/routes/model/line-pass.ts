import { bboxOf, bboxesOverlap, type BBox, type LngLat } from '@/shared/utils/geo';

import type { BesideStretch } from './beside-source';
import { hotspotRing, type Hotspot } from './hotspots';
import { hash53 } from './pass-hash';
import { servedBy, directionLine, type Direction } from './routes';
import { skipsBox } from './skips-box';
import { passBounds } from '../geo/pass';
import { passStretches } from '../geo/pass-runs';
import type { Ring } from '../geo/ring';

/*
 * The orange stretches as a direction's line file carries them.
 *
 * Working out where a lit line passes its hintuans is a metre-by-metre walk
 * of the line near every box it reaches, done on the phone as each lit
 * line's full line arrives. In the cheap-phone timer (CPU 4× slower), on an
 * unminified build with the profiler attached, 79 ms of the main thread
 * after a six-route list tap and 39 ms after a trip tap (the medians of
 * three). On the minified build, as shipped, taking them from the file
 * took 41 ms off the list tap's total blocking time (207 -> 166 ms); the
 * trip tap's change (208 -> 193 ms) was within its run-to-run spread. The
 * publish works the stretches out once a night instead
 * (scripts/publish/line-file.mjs), with these very functions, and writes
 * them into each line file beside the line: `pass`, the stretches, and
 * `passKey`, a short hash of what they were worked out against — the id
 * and the rounded box of every hintuan the route stops at whose ground the
 * line reaches, and of each it stops at beside its line (ADR 0013), whose ids
 * the file lists as `beside` when there are any. Pure, and nothing from npm:
 * the publish workflow runs without `npm ci`.
 *
 * The app works the key out again from the index it has, and takes the
 * stretches from the file only when the two agree; otherwise it walks the
 * line itself. That is a line file with no `pass`, a line file and an index
 * from different publishes (the service worker answers each from its own
 * store when the network is slow), a hintuan moved, added or no longer
 * stopped at since, a rule changed since (PASS_RULE), and the studio, whose
 * lines never carry any.
 */

/**
 * The rule the stretches were worked out by, mixed into every key. Bump it
 * whenever what passStretches paints changes — PASS_WITHIN_M, the step, the
 * walk — so that line files published by the old rule are worked out again
 * by the new one until the next publish, rather than painted as they were.
 * tests/unit/pass-stretches-test.mjs pins what the rule paints on a small
 * map, and fails until this is bumped.
 */
export const PASS_RULE = 1;

/** A hintuan's box as the stretches are worked out against it: its ring, and the ground a line must reach (passBounds). */
export interface PassBox {
  hotspot: Hotspot;
  ring: Ring;
  bounds: BBox;
}

/** One orange stretch, as the map's source takes it: its direction's id on it, for the lighting. */
export interface PassFeature {
  type: 'Feature';
  properties: { id: string; routeId: string };
  geometry: { type: 'LineString'; coordinates: LngLat[] };
}

/** A box a line file says its line stops at beside it, and the ends of its stretch in metres along the file's line. */
export interface BesideRef {
  id: string;
  from: number;
  to: number;
}

/** What a line file carries of its orange stretches: their points, what they were worked out against, and the boxes beside the line. */
export interface LinePass {
  pass: LngLat[][];
  passKey: string;
  beside: BesideRef[];
}

/** A beside stretch on its way into a key: its box as the index has it, and where it lies along the line. */
interface BesideKeyed {
  box: PassBox;
  from: number;
  to: number;
}

/** Every hintuan with a box: what the stretches are worked out against. */
export function passBoxes(hotspots: readonly Hotspot[]): readonly PassBox[] {
  return hotspots
    .filter((s) => s.kind === 'hintuan' && s.area)
    .map((s) => {
      const ring = hotspotRing(s);
      return { hotspot: s, ring, bounds: passBounds(ring) };
    });
}

/**
 * The boxes a direction's stretches are worked out against, in the order
 * they are walked: only those whose ground the line's own bounds reach — on
 * a big map most directions and most boxes are nowhere near each other —
 * and only the hintuans its route stops at: a train's track over a jeep
 * hintuan is not a stretch of its ride (servedBy), nor is a box bound the
 * other way (skipsBox).
 */
export function boxesReached(
  v: Direction,
  line: readonly LngLat[],
  boxes: readonly PassBox[],
): PassBox[] {
  const reach = bboxOf(line);
  return boxes.filter(
    ({ hotspot, bounds }) =>
      bboxesOverlap(reach, bounds) && servedBy(hotspot, v.route) && !skipsBox(hotspot, v),
  );
}

/** The stretches of `line` past these boxes, box by box in their order. */
function stretchesAlong(line: readonly LngLat[], reached: readonly PassBox[]): LngLat[][] {
  return reached.flatMap(({ ring }) => passStretches(line, ring));
}

/** One stretch as the map source takes it. */
export const passFeature = (v: Direction, coordinates: LngLat[]): PassFeature => ({
  type: 'Feature',
  properties: { id: v.id, routeId: v.routeId },
  geometry: { type: 'LineString', coordinates },
});

/**
 * One direction's orange stretches past these boxes, worked out afresh, and
 * `beside`, its beside stretches as worked out elsewhere (beside-slot.ts):
 * this file works none out, so the rule's code stays out of the public page.
 * The same stretches as linePass gives, without the listing and key a line
 * file carries, which only the publish and the check write.
 */
export function stretchesPast(
  v: Direction,
  boxes: readonly PassBox[],
  beside: readonly BesideStretch[] = [],
): PassFeature[] {
  const line = directionLine(v);
  if (line.length < 2) return [];
  const pass = [
    ...stretchesAlong(line, boxesReached(v, line, boxes)),
    ...beside.map((b) => b.stretch),
  ];
  return pass.map((coordinates) => passFeature(v, coordinates));
}

/**
 * The key of a set of stretches: a short hash of the rule and of each box
 * they were worked out against, in order, by its hintuan's id and its
 * corners in millionths of a degree (the 6 decimals the publish writes),
 * then each box beside the line the same way, marked, with where its
 * stretch lies along the line in centimetres. With none beside, the key is the
 * one an app from before the beside rule works out, so the line files still
 * serve it. The same boxes give the same key in the publish and in any
 * browser: whole numbers and Math.imul only.
 */
export function passKey(reached: readonly PassBox[], beside: readonly BesideKeyed[] = []): string {
  let text = `${PASS_RULE}`;
  const corners = (ring: Ring) =>
    ring.map(([x, y]) => `${Math.round(x * 1e6)},${Math.round(y * 1e6)};`).join('');
  const cm = (m: number) => Math.round(m * 100);
  for (const { hotspot, ring } of reached) text += `|${hotspot.id}:${corners(ring)}`;
  for (const { box, from, to } of beside)
    text += `|s${box.hotspot.id}@${cm(from)}-${cm(to)}:${corners(box.ring)}`;
  return hash53(text).toString(36);
}

/**
 * What the publish writes into a direction's line file: its stretches past
 * the index's boxes, exactly as stretchesPast works them out in the app — the
 * same points, not rounded, since JSON carries a number exactly — and their
 * key, and `beside`, its beside stretches (as stretchesPast takes them): their
 * boxes are listed with where each stretch lies along the line, and their
 * stretches come last in `pass`, one each, in that order (publishedBeside
 * reads them so). A line of fewer than two points has none, and the key of no
 * box.
 */
export function linePass(
  v: Direction,
  boxes: readonly PassBox[],
  besideStretches: readonly BesideStretch[] = [],
): LinePass {
  const line = directionLine(v);
  if (line.length < 2) return { pass: [], passKey: passKey([]), beside: [] };
  const reached = boxesReached(v, line, boxes);
  const beside = besideStretches.flatMap(({ hotspot, stretch, from, to }) => {
    const box = boxes.find((b) => b.hotspot.id === hotspot.id);
    return box ? [{ box, stretch, from, to }] : [];
  });
  return {
    pass: [...stretchesAlong(line, reached), ...beside.map((b) => b.stretch)],
    passKey: passKey(reached, beside),
    beside: beside.map(({ box, from, to }) => ({ id: box.hotspot.id, from, to })),
  };
}

import { haversine, lineLength, type LngLat } from '@/shared/utils/geo';

import { beside } from './beside-slot';
import { directionEndBoxes } from './end-boxes';
import { hotspotRing, type Hotspot } from './hotspots';
import { placeKey } from './places';
import { directionLine, isLoop, type Direction } from './routes';
import { otherStopsM, runEnd } from './row-run';
import { skipsBox } from './skips-box';
import { drawnFromTheEnd, firstPassed, listedAlong, loopTimeline, timelineFor } from './timeline';
import type { Timeline } from './timeline';
import { passStretches } from '../geo/pass-runs';

/*
 * A direction ridden: its line in the jeep's order, its timeline of
 * hintuans, and the ride cut short at one.
 */

/**
 * A saved direction as a string of places, for its card: its route's two ends
 * resolved to hotspots, and the hotspots its links say it passes, in order.
 */
export function routeTimeline(
  v: Direction,
  hotspots: readonly Hotspot[],
  along: readonly Hotspot[],
  tipId: string | null = null,
): Timeline {
  // A loop has no ends: its trip leaves from its tip and comes back to it.
  if (isLoop(v)) return loopTimeline(along, tipId);
  const head = hotspots.find((s) => s.id === v.route?.headHotspotId) ?? null;
  const tail = hotspots.find((s) => s.id === v.route?.tailHotspotId) ?? null;
  return timelineFor(head, tail, v.reversed, along, directionLine(v)[0]);
}

/** Distance along the line of a point lying on it: the first segment that holds the point wins. */
function distanceAlong(line: readonly LngLat[], p: LngLat): number {
  let cum = 0;
  for (let i = 1; i < line.length; i++) {
    const ab = haversine(line[i - 1], line[i]);
    const ap = haversine(line[i - 1], p);
    // On the segment when going a → p → b adds nothing to a → b.
    if (ap + haversine(p, line[i]) - ab < 0.05) return cum + ap;
    cum += ab;
  }
  return cum;
}

/** The point `metres` along the line, and the last vertex before it. */
function pointAt(line: readonly LngLat[], metres: number): { point: LngLat; index: number } {
  let cum = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const seg = haversine(a, b);
    if (cum + seg >= metres && seg > 0) {
      const t = (metres - cum) / seg;
      return { point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], index: i - 1 };
    }
    cum += seg;
  }
  return { point: line[line.length - 1], index: line.length - 2 };
}

/** One get-off circle of the ride-to preview: a mini hotspot, the middle of its orange stretch, and how far in that is. */
interface RideDot {
  hotspotId: string;
  at: LngLat;
  metres: number;
}

/**
 * The ride cut short at one hintuan: where its row's dot sits (`at`), how far
 * in (`metres`) and which box it is (`endHotspotId`), which the picks, the
 * camera and rowStops read. The row is a place; each of its mini hotspots the
 * line passes gets a dot at the middle of its orange stretch
 * (`passStretches`, the one rule, walked rather than the stored `sequence`,
 * which indexes the editor's full line and overshoots the published, thinned
 * one). The ride ends at the last dot of the row's own run (row-run.ts).
 */
export function rideCut(
  v: Direction,
  hotspots: readonly Hotspot[],
  rowHotspotId: string,
): { metres: number; at: LngLat; endHotspotId: string } | null {
  const row = hotspots.find((s) => s.id === rowHotspotId);
  const ride = travelLine(v, hotspots);
  if (!row || ride.length < 2) return null;
  const key = placeKey(row);
  const dots: RideDot[] = [];
  for (const s of hotspots) {
    if (!listedAlong(s, v.route) || skipsBox(s, v) || placeKey(s) !== key) continue;
    const piece = passStretches(ride, hotspotRing(s))[0];
    if (!piece) continue;
    const metres = distanceAlong(ride, piece[0]) + lineLength(piece) / 2;
    dots.push({ hotspotId: s.id, at: pointAt(ride, metres).point, metres });
  }
  // A place the line passes no box of is cut level with its box, if it stops there beside it (beside-slot.ts).
  if (dots.length === 0) dots.push(...(beside()?.dots(v, ride, hotspots, key) ?? []));
  const end =
    dots.length > 1 ? runEnd(dots, rowHotspotId, otherStopsM(v, ride, hotspots, key)) : dots[0];
  if (!end || end.metres < 1) return null;
  return { metres: end.metres, at: pointAt(ride, end.metres).point, endHotspotId: end.hotspotId };
}

/**
 * A ride between two picks on a trip (Figma TimelineRouteDetail, 4137:9886):
 * `ridden` from the start to the end, `before` from where the direction
 * leaves to the ride, and `rest` from the ride on to where it goes. The map
 * draws `before` and `rest` in the card's pale (useRideRest). `metres` is the
 * ride's own length, for the Distance tile and a jeep's fare; `from` and `at`
 * are where it starts and ends. `isBackwards`: the end comes before the start
 * on the line, and `ridden` runs back along it, from the start to the end.
 */
interface RideSpan {
  before: LngLat[];
  ridden: LngLat[];
  rest: LngLat[];
  metres: number;
  from: LngLat;
  at: LngLat;
  isBackwards: boolean;
}

/**
 * The ride on `v` from the start row to the end row. A null start is the
 * Start, and a null end the End, where their labels sit (directionEndBoxes).
 * Each pick sits where its row's dot does, at the middle of the stretch past
 * the last box of its row's own run (rideCut's `at`, rowStops; row-run.ts). An end before the start is
 * ridden back along the trip's own line, the Start and the End left where they
 * were picked, rather than switched (the owner's call). Null when nothing is
 * picked, or when the line misses a picked row's box (shown picked, unpriced).
 */
export function rideSpan(
  v: Direction,
  hotspots: readonly Hotspot[],
  startId: string | null,
  endId: string | null,
  tipId: string | null = null,
): RideSpan | null {
  if (startId === null && endId === null) return null;
  const line = travelLine(v, hotspots);
  if (line.length < 2) return null;
  if (isLoop(v)) {
    // A null start is the tip, where the trip leaves; a null end, the tip again.
    const tip = tipMetres(v, hotspots, tipId);
    const s = startId === null ? tip : rideCut(v, hotspots, startId)?.metres;
    const e = endId === null ? tip : rideCut(v, hotspots, endId)?.metres;
    return s === undefined || e === undefined ? null : loopSpan(line, s, e);
  }
  const { fromM, toM } = directionEndBoxes(v, hotspots, line);
  const start = startId === null ? fromM : rideCut(v, hotspots, startId)?.metres;
  const end = endId === null ? toM : rideCut(v, hotspots, endId)?.metres;
  if (start === undefined || end === undefined) return null;
  return spanAlong(line, start, end);
}

/**
 * The ride on `v` from the start row to one of the trip's own ends, picked
 * from its row with the start kept (the owner's call): on to the End, or back
 * to the Start, where their labels sit. Null when the line misses the start's box.
 */
export function rideToEnd(
  v: Direction,
  hotspots: readonly Hotspot[],
  startId: string,
  end: 'from' | 'to',
  tipId: string | null = null,
): RideSpan | null {
  const line = travelLine(v, hotspots);
  if (line.length < 2) return null;
  if (isLoop(v)) {
    // Either end row is the tip: the ride goes on round to it.
    const tip = tipMetres(v, hotspots, tipId);
    const s = rideCut(v, hotspots, startId)?.metres;
    return s === undefined || tip === undefined ? null : loopSpan(line, s, tip);
  }
  const start = rideCut(v, hotspots, startId)?.metres;
  if (start === undefined) return null;
  const ends = directionEndBoxes(v, hotspots, line);
  return spanAlong(line, start, end === 'from' ? ends.fromM : ends.toM);
}

/**
 * A ride round a loop from `start` metres in to `end`: only ever forward, on
 * past the seam if it must, and the whole way round when the end is where the
 * start is (the end row being the tip). The line is rotated to leave from the
 * start, so the ride is its first stretch and the rest is what remains.
 */
function loopSpan(line: readonly LngLat[], start: number, end: number): RideSpan | null {
  const ring = closedRing(line);
  const whole = lineLength(ring);
  if (whole < 1) return null;
  const gap = (((end - start) % whole) + whole) % whole;
  return spanAlong(loopFrom(ring, start), 0, gap < 1 ? whole : gap);
}

/**
 * The line closed on its first point: as it is when it already ends there,
 * else with that point added. A loop's length, its cuts and its rotation are
 * all measured on this, so a line that stops a few metres short is one ring.
 */
function closedRing(line: readonly LngLat[]): readonly LngLat[] {
  const first = line[0];
  const last = line[line.length - 1];
  return !first || (first[0] === last[0] && first[1] === last[1]) ? line : [...line, first];
}

/**
 * Where the trip leaves from, in metres along the drawn line: the tip, or with
 * none the first place the line stops at, passed or beside it (its first row,
 * where loopTimeline starts too). Undefined when it stops at none.
 */
function tipMetres(v: Direction, hotspots: readonly Hotspot[], tipId: string | null) {
  if (tipId !== null) return rideCut(v, hotspots, tipId)?.metres;
  const line = directionLine(v);
  const stops = hotspots.filter((s) => !skipsBox(s, v));
  const first = firstPassed(line, stops, v.route);
  const besides = (beside()?.dots(v, line, hotspots, null) ?? []).map((d) => d.metres);
  const cuts = [first && rideCut(v, hotspots, first.id)?.metres, ...besides];
  const found = cuts.filter((m): m is number => m !== undefined);
  return found.length ? Math.min(...found) : undefined;
}

/**
 * A closed line rotated to leave from `metres` along it and come back to the
 * same point: the way a ride round a loop reads from its start. A line that
 * stops a few metres short of its start is closed first. Metres past the
 * line's length go round again.
 */
export function loopFrom(line: readonly LngLat[], metres: number): LngLat[] {
  if (line.length < 2) return [...line];
  const ring = closedRing(line);
  const whole = lineLength(ring);
  const at = whole > 0 ? ((metres % whole) + whole) % whole : 0;
  const { point, index } = pointAt(ring, at);
  const rotated = [point, ...ring.slice(index + 1), ...ring.slice(1, index + 1), point];
  // A rotation that lands on a vertex would repeat it.
  return rotated.filter(
    (p, i) => i === 0 || p[0] !== rotated[i - 1][0] || p[1] !== rotated[i - 1][1],
  );
}

/**
 * A loop's line as the trip rides it: closed and rotated to leave from the
 * tip, so the arrows and the glow run forward from there round to there
 * again. With no tip, as drawn.
 */
export function tipLine(
  v: Direction,
  hotspots: readonly Hotspot[],
  tipId: string | null,
): readonly LngLat[] {
  const line = travelLine(v, hotspots);
  if (!isLoop(v) || tipId === null) return line;
  const tip = rideCut(v, hotspots, tipId);
  return tip ? loopFrom(line, tip.metres) : line;
}

/**
 * The ride along `line` from `start` metres in to `end`, back along it when
 * the end comes first; null for a ride of under a metre.
 */
function spanAlong(line: readonly LngLat[], start: number, end: number): RideSpan | null {
  if (Math.abs(end - start) < 1) return null;
  const s = pointAt(line, start);
  const e = pointAt(line, end);
  const isBackwards = end < start;
  // The pick the line reaches first and the one it reaches last, whichever
  // is the start: the pale runs up to the one and on from the other.
  const [upper, lower] = isBackwards ? [e, s] : [s, e];
  const [first, last] = isBackwards ? [end, start] : [start, end];
  const between = [upper.point, ...line.slice(upper.index + 1, lower.index + 1), lower.point];
  // Nothing to pale before the origin or after the destination: an empty
  // line, not a point or a sliver the float sums leave.
  return {
    before: first < 1 ? [] : [...line.slice(0, upper.index + 1), upper.point],
    ridden: isBackwards ? between.reverse() : between,
    rest: lineLength(line) - last < 1 ? [] : [lower.point, ...line.slice(lower.index + 1)],
    metres: Math.abs(end - start),
    from: s.point,
    at: e.point,
    isBackwards,
  };
}

/**
 * The direction's line in travel order: from where it leaves to where it is
 * going, whichever way it was drawn (drawnFromTheEnd). What the arrows, the
 * glow and the ride-to cut follow.
 *
 * Read-only: a line drawn from the far end comes back as its reversed copy,
 * made once per line and kept (reversedOf), so the same line turned round is
 * the same array every render. Which way round is still asked each time, of
 * the hotspots as they are now.
 */
export function travelLine(v: Direction, hotspots: readonly Hotspot[]): readonly LngLat[] {
  const line = directionLine(v);
  // A loop's line is as it was drawn, the way the jeeps go: there are no ends to orient it by.
  if (line.length < 2 || isLoop(v)) return line;
  const head = hotspots.find((s) => s.id === v.route?.headHotspotId);
  const tail = hotspots.find((s) => s.id === v.route?.tailHotspotId);
  const [from, to] = v.reversed ? [tail, head] : [head, tail];
  if (!from || !to) return line;
  return drawnFromTheEnd(line[0], from, to) ? reversedOf(line) : line;
}

const reversed = new WeakMap<readonly LngLat[], readonly LngLat[]>();

/**
 * The line turned round, made once per array. Keyed on the line array itself,
 * which is safe as lineBounds's box is (geo.ts): a loaded line is one array
 * for as long as it is loaded and no line is changed in place, so a new line
 * — a full line read, a save, a reload — is a new key, never a stale copy;
 * and the copy is handed out read-only, so no caller can change what the next
 * one gets. Otherwise every hook that asks (the chevrons, the babaan sides,
 * the ride-to cut) would make a copy of its own each time it runs.
 */
function reversedOf(line: readonly LngLat[]): readonly LngLat[] {
  let r = reversed.get(line);
  if (!r) {
    r = [...line].reverse();
    reversed.set(line, r);
  }
  return r;
}

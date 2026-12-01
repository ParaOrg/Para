import type { LngLat } from '@/shared/utils/geo';

import { besideMetres } from './beside-source';
import { directionEndBoxes, endBoxesAlong, type EndBoxes } from './end-boxes';
import type { Hotspot } from './hotspots';
import { placeKey } from './places';
import { rideCut, routeTimeline, travelLine } from './ride';
import type { Direction, ServedRoute } from './routes';
import { drawnFromTheEnd, timelineFor, type Timeline, type TimelineRow } from './timeline';

/** Which end a run of rows lies past: before the Start, or past the End. */
export type PastEnd = 'start' | 'end';

/** What a screen reader hears at the first row past each end, as the divider shows it. */
export const PAST_END_WORDS: Record<PastEnd, string> = {
  start: 'Before the Start',
  end: 'Past the End',
};

/**
 * A timeline with the rows its line passes past its own ends apart: `before`,
 * the hintuans it passes before the Start's box, listed above the Start, and
 * `after`, those past the End's, listed under the End. `between` keeps the
 * rest. A loop has none.
 */
export interface EndsTimeline extends Timeline {
  before: TimelineRow[];
  after: TimelineRow[];
}

/**
 * Where the whole ride from a trip's Start to its End lies along its travel
 * line, in metres (directionEndBoxes): `fromM` and `toM`, and `lineM`, the
 * length of the line they were measured on, the overview or the full line.
 */
export interface TripSpan {
  fromM: number;
  toM: number;
  lineM: number;
}

/** A trip's timeline, as its card reads it: its rows, and where its whole ride lies. */
export interface TripTimeline extends EndsTimeline {
  span: TripSpan;
}

/**
 * The timeline's rows past its ends, apart: a row lies before the Start or
 * past the End where a ride to it would end there, at the middle of the first
 * pass of its place's last box along the line, as rideCut measures it, or a
 * row the line stops at beside its box where `besideM` puts it, the middle
 * of the stretch level with the box (ADR 0013). A row the line reaches
 * neither way stays between.
 */
function splitAtEnds(
  timeline: Timeline,
  hotspots: readonly Hotspot[],
  ends: EndBoxes,
  besideM: (row: TimelineRow) => number | null,
) {
  const { fromM, toM, lineM, passes } = ends;
  if (fromM === 0 && toM === lineM) return { ...timeline, before: [], after: [] };
  const firsts = passes.filter((p, i) => passes.findIndex((q) => q.hotspot === p.hotspot) === i);
  const metresOf = (row: TimelineRow) => {
    const box = hotspots.find((s) => s.id === row.id);
    const key = box && placeKey(box);
    const cuts = firsts.filter((p) => p.hotspot.kind === 'hintuan' && placeKey(p.hotspot) === key);
    return cuts.length ? Math.max(...cuts.map((p) => p.m)) : besideM(row);
  };
  const where = (row: TimelineRow) => {
    const m = metresOf(row);
    if (m === null) return 'between';
    if (m < fromM) return 'before';
    return m > toM ? 'after' : 'between';
  };
  const rows = (part: string) => timeline.between.filter((r) => where(r) === part);
  return { ...timeline, before: rows('before'), between: rows('between'), after: rows('after') };
}

/** The open trip's timeline (routeTimeline), its rows past its ends apart, and its whole ride. */
export function tripTimeline(
  v: Direction,
  hotspots: readonly Hotspot[],
  along: readonly Hotspot[],
  tipId: string | null = null,
): TripTimeline {
  const ends = directionEndBoxes(v, hotspots, travelLine(v, hotspots));
  const { fromM, toM, lineM } = ends;
  const besideM = (row: TimelineRow) => rideCut(v, hotspots, row.id)?.metres ?? null;
  const timeline = splitAtEnds(routeTimeline(v, hotspots, along, tipId), hotspots, ends, besideM);
  return { ...timeline, span: { fromM, toM, lineM } };
}

/**
 * A line being drawn as its timeline (timelineFor), its rows past its ends
 * apart as a saved trip's are: the save panel's Route line. `line` as drawn.
 */
export function drawnTimeline(
  [head, tail]: readonly [Hotspot | null | undefined, Hotspot | null | undefined],
  reversed: boolean,
  along: readonly Hotspot[],
  line: readonly LngLat[],
  hotspots: readonly Hotspot[],
  route: ServedRoute,
): EndsTimeline {
  const [from, to] = reversed ? [tail, head] : [head, tail];
  const isBack = !!from && !!to && line.length > 1 && drawnFromTheEnd(line[0], from, to);
  const travel = isBack ? [...line].reverse() : line;
  const ends = from && to ? { route, head: from, tail: to } : null;
  const timeline = timelineFor(head, tail, reversed, along, line[0]);
  const travelEnds = { from: from ?? undefined, to: to ?? undefined };
  const besideM = (row: TimelineRow) => {
    const box = hotspots.find((s) => s.id === row.id);
    return box ? besideMetres(travel, hotspots, route, travelEnds, placeKey(box)) : null;
  };
  return splitAtEnds(timeline, hotspots, endBoxesAlong(travel, hotspots, ends), besideM);
}

/** A timeline's rows in the order the card lists them: before the Start, the Start, …, the End, after it. */
export function tripRows(t: EndsTimeline): TimelineRow[] {
  return [...t.before, t.from, ...t.between, t.to, ...t.after].filter((r) => r !== null);
}

/**
 * The whole ride's metres, from the Start to the End: the line's length on its
 * full line (the index's `metres`, so an overview never prices it), less what
 * it runs before the Start and after the End, measured on the line the trip
 * holds. A few metres off on an overview, exact once the full line is read.
 */
export function wholeRideMetres(v: Direction, { fromM, toM, lineM }: TripSpan): number {
  return (v.metres ?? lineM) - fromM - (lineM - toM);
}

import { directionEndBoxes, type EndBoxes } from './end-boxes';
import type { Hotspot } from './hotspots';
import { placeKey } from './places';
import { rideCut, routeTimeline, travelLine } from './ride';
import type { Direction } from './routes';
import { runEnd } from './row-run';
import type { Timeline, TimelineRow } from './timeline';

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
 * pass of the last box of its own run (row-run.ts), as rideCut measures it, or
 * a row the line stops at beside its box where `besideM` puts it, the middle
 * of the stretch level with the box (ADR 0013). A row the line reaches
 * neither way stays between.
 */
export function splitAtEnds(
  timeline: Timeline,
  hotspots: readonly Hotspot[],
  ends: EndBoxes,
  besideM: (row: TimelineRow) => number | null,
) {
  const { fromM, toM, lineM, passes } = ends;
  if (fromM === 0 && toM === lineM) return { ...timeline, before: [], after: [] };
  const placeOf = (id: string | undefined) => {
    const box = hotspots.find((s) => s.id === id);
    return box ? placeKey(box) : null;
  };
  const ownEnds = new Set([placeOf(timeline.from?.id), placeOf(timeline.to?.id)]);
  // Every stop along the line, as rideCut reads them: the first pass of each hintuan's box, but
  // the ends' places, and where the line stops beside a row's box when it passes none of its place.
  const stops = passes
    .filter((p, i) => passes.findIndex((q) => q.hotspot === p.hotspot) === i)
    .filter((p) => p.hotspot.kind === 'hintuan' && !ownEnds.has(placeKey(p.hotspot)))
    .map((p) => ({ hotspotId: p.hotspot.id, place: placeKey(p.hotspot), metres: p.m }));
  for (const row of timeline.between) {
    const place = placeOf(row.id);
    if (place === null || stops.some((s) => s.place === place)) continue;
    const m = besideM(row);
    if (m !== null) stops.push({ hotspotId: row.id, place, metres: m });
  }
  const metresOf = (row: TimelineRow) => {
    const place = placeOf(row.id);
    const own = stops.filter((s) => s.place === place);
    const otherM = stops.filter((s) => s.place !== place).map((s) => s.metres);
    return runEnd(own, row.id, otherM)?.metres ?? null;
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

import type { LngLat } from '@/shared/utils/geo';

import { placeMark } from './mark-placement';
import { modeAt } from './trail-parts';
import type { ContributionMode } from '../data/contribution-events';
import type { Contribution, ContributionDetail } from '../data/contributions-read';

/** The longest recording the database takes (its contribution_check), in milliseconds. */
const LONGEST_MS = 6 * 60 * 60 * 1000;

/** What Para says where a recording may have been cut. */
export const CUT_WORDS = 'Cut at 6 hours';

/** Exactly as long as Para takes: its phone may hold more, and nothing else says so. */
export const isCutAtLimit = (c: Pick<Contribution, 'startedAt' | 'endedAt'>): boolean =>
  c.endedAt - c.startedAt === LONGEST_MS;

/** One thing along a recording: where it began, a stop flagged, a hinto, or where it ended. */
export interface WayPoint {
  key: string;
  kind: 'start' | 'flag' | 'hinto' | 'end';
  time: number;
  /** Where, or null where the trail holds no point to place it by. */
  at: LngLat | null;
  /** How the contributor moved from here on: the colour of the line to the next one. */
  mode: ContributionMode;
  /** The contributor's words on a stop flagged; null for none. */
  note: string | null;
  /** How long a hinto was; 0 for the rest. */
  seconds: number;
}

/** A stop flagged or a hinto: what its contributor marked, not where it began or ended. */
export const isMark = ({ kind }: WayPoint): boolean => kind === 'flag' || kind === 'hinto';

/** A stop flagged or a hinto may start a hintuan's box, where it was made on a ride. */
export const canDrawHintuan = (point: WayPoint): boolean =>
  isMark(point) && point.mode === 'ride' && point.at !== null;

const pointOf =
  (parts: ContributionDetail['parts']) =>
  (over: Pick<WayPoint, 'key' | 'kind' | 'time' | 'at'> & Partial<WayPoint>): WayPoint => ({
    mode: modeAt(parts, over.time),
    note: null,
    seconds: 0,
    ...over,
  });

/** The stops flagged and the hintos of a recording, in the order they happened. */
export function marksAlong({ trail, marks, hintos, parts }: ContributionDetail): WayPoint[] {
  const point = pointOf(parts);
  return [
    ...marks.map(({ at: time, note }, i) =>
      point({ key: `flag-${i}`, kind: 'flag', time, at: placeMark(trail, time), note }),
    ),
    ...hintos.map(({ seq, startedAt: time, at, seconds }) =>
      point({ key: `hinto-${seq}`, kind: 'hinto', time, at, seconds }),
    ),
  ].sort((a, b) => a.time - b.time);
}

/** Everything along a recording in the order it happened: its start, its stops and hintos, its end. */
export function alongTheWay(c: Contribution, detail: ContributionDetail): WayPoint[] {
  const { trail, parts } = detail;
  const point = pointOf(parts);
  return [
    point({ key: 'start', kind: 'start', time: c.startedAt, at: trail[0]?.at ?? null }),
    ...marksAlong(detail),
    point({ key: 'end', kind: 'end', time: c.endedAt, at: trail.at(-1)?.at ?? null }),
  ];
}

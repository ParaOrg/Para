import type { WayPoint } from './along-the-way';
import { duration, manilaClock, manilaClockSpan, minutes } from './contribution-format';
import type { RecordingGap } from './recording-gaps';
import type { Stretch } from './recording-stretches';
import { WayMark } from './way-mark';
import type { RideMark } from './way-metres';
import { wayWords, type PlaceOf } from './way-words';
import type { Contribution } from '../data/contributions-read';
import type { PlainMark, StripMark, StripStretch } from '../strip/strip-parts';

const count = (many: number, one: string, more: string) => `${many} ${many === 1 ? one : more}`;

/** Beside the strip's title: when it was, and what is along it, which a phone has no room for. */
export function stripSummary(c: Contribution, way: readonly WayPoint[], isShort: boolean): string {
  const when = manilaClockSpan(c.startedAt, c.endedAt);
  if (isShort) return when;
  const many = (kind: WayPoint['kind']) => way.filter((place) => place.kind === kind).length;
  const along = [
    count(many('flag'), 'flagged stop', 'flagged stops'),
    count(many('hinto'), 'hinto', 'hintos'),
  ].join(', ');
  return `${when} · ${along}`;
}

/** Where a time falls along the whole recording, from 0 to 1. */
const shareOf = (c: Contribution, time: number): number =>
  Math.min(1, Math.max(0, (time - c.startedAt) / Math.max(1, c.endedAt - c.startedAt)));

const MODE_NAME = { walk: 'Lakad', ride: 'Sakay' } as const;

/** What a stretch says of itself, and what of it where there is little room; under half a minute, nothing. */
const saidOf = (name: string, ms: number) => {
  const short = Math.round(ms / 60_000) > 0 ? duration(ms) : '';
  return { label: short && `${name} ${short}`, short };
};

/** What is left of a stretch of time without the gaps in it, in order. */
function without(
  { from, to }: Pick<Stretch, 'from' | 'to'>,
  gaps: readonly RecordingGap[],
): RecordingGap[] {
  const pieces: RecordingGap[] = [];
  let at = from;
  for (const gap of gaps) {
    if (gap.to <= at || gap.from >= to) continue;
    if (gap.from > at) pieces.push({ from: at, to: gap.from });
    at = gap.to;
  }
  if (at < to) pieces.push({ from: at, to });
  return pieces;
}

/**
 * The recording's walks and rides by time, and between them where the phone lost its place: a ride
 * it was lost in the middle of is told in two, each with its own time.
 */
export function stripStretches(
  c: Contribution,
  stretches: readonly Stretch[],
  gaps: readonly RecordingGap[],
): StripStretch[] {
  const stretchOf = (
    key: string,
    look: StripStretch['look'],
    name: string,
    { from, to }: RecordingGap,
  ) => ({
    key,
    look,
    from: shareOf(c, from),
    to: shareOf(c, to),
    ...saidOf(name, to - from),
  });
  return [
    ...stretches.flatMap((stretch) =>
      without(stretch, gaps).map((piece) =>
        stretchOf(`${stretch.mode}-${piece.from}`, stretch.mode, MODE_NAME[stretch.mode], piece),
      ),
    ),
    ...gaps.map((gap) => stretchOf(`gap-${gap.from}`, 'gap', 'No signal', gap)),
  ].sort((a, b) => a.from - b.from);
}

/** The most of a stop's note said with its name: its card has the whole of it. */
const NOTE_SAID = 60;

const noteSaid = (note: string | null): string | null => {
  const characters = Array.from(note ?? '');
  return characters.length > NOTE_SAID
    ? `${characters.slice(0, NOTE_SAID).join('').trimEnd()}…`
    : note;
};

/** Everything along the recording, by its time. */
export const stripMarks = (
  c: Contribution,
  way: readonly WayPoint[],
  placeOf: PlaceOf,
): StripMark[] =>
  way.map((place) => {
    const { key, kind, time, seconds } = place;
    const { title, detail } = wayWords(c, { ...place, note: noteSaid(place.note) }, placeOf);
    return {
      key,
      at: shareOf(c, time),
      icon: <WayMark kind={kind} />,
      name: kind === 'hinto' ? `Hinto ${minutes(seconds)}` : title,
      detail: manilaClock(time),
      label: `${title}, ${detail}`,
    };
  });

/** The stops flagged and the hintos on one ride, by how far along it they are. */
export const partStripMarks = (marks: readonly RideMark[], totalM: number): PlainMark[] =>
  marks.map(({ key, kind, metres }) => ({
    key,
    at: metres / totalM,
    icon: <WayMark kind={kind} />,
  }));

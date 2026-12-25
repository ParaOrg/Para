import type { WayPoint } from './along-the-way';
import { duration, manilaClock, manilaClockSpan, minutes } from './contribution-format';
import type { RecordingGap } from './recording-gaps';
import { PauseIcon } from './recording-icons';
import type { Stretch } from './recording-stretches';
import { WayMark } from './way-mark';
import type { RideMark } from './way-metres';
import { wayWords, type PlaceOf } from './way-words';
import type { Contribution } from '../data/contributions-read';
import type { PlainMark, StripMark, StripStretch } from '../strip/strip-parts';

const count = (many: number, one: string, more: string) => `${many} ${many === 1 ? one : more}`;

/** Beside the strip's title: when it was, and what is along it. */
export function stripSummary(c: Contribution, way: readonly WayPoint[]): string {
  const many = (kind: WayPoint['kind']) => way.filter((place) => place.kind === kind).length;
  const along = [
    count(many('flag'), 'flagged stop', 'flagged stops'),
    count(many('hinto'), 'hinto', 'hintos'),
  ].join(', ');
  return `${manilaClockSpan(c.startedAt, c.endedAt)} · ${along}`;
}

/** Where a time falls along the whole recording, from 0 to 1. */
const shareOf = (c: Contribution, time: number): number =>
  Math.min(1, Math.max(0, (time - c.startedAt) / Math.max(1, c.endedAt - c.startedAt)));

/** The recording's walks and rides by time, and over them where the phone lost its place. */
export function stripStretches(
  c: Contribution,
  stretches: readonly Stretch[],
  gaps: readonly RecordingGap[],
): StripStretch[] {
  return [
    ...stretches.map(({ piece, mode, from, to, milliseconds }) => ({
      key: `${mode}-${piece}`,
      from: shareOf(c, from),
      to: shareOf(c, to),
      look: mode,
      label: `${mode === 'walk' ? 'Lakad' : 'Sakay'} ${duration(milliseconds)}`,
    })),
    ...gaps.map(({ from, to }) => ({
      key: `gap-${from}`,
      from: shareOf(c, from),
      to: shareOf(c, to),
      look: 'gap' as const,
      label: `No signal ${duration(to - from)}`,
    })),
  ];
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
    const isHinto = kind === 'hinto';
    return {
      key,
      at: shareOf(c, time),
      kind: isHinto ? 'pill' : 'pin',
      icon: isHinto ? <PauseIcon /> : <WayMark kind={kind} />,
      name: isHinto ? minutes(seconds) : title,
      detail: manilaClock(time),
      label: `${title}, ${detail}`,
    };
  });

/** The stops flagged and the hintos on one ride, by how far along it they are. */
export const partStripMarks = (marks: readonly RideMark[], totalM: number): PlainMark[] =>
  marks.map(({ key, kind, metres, seconds }) => ({
    key,
    at: metres / totalM,
    kind: kind === 'hinto' ? 'pill' : 'pin',
    icon: kind === 'hinto' ? <PauseIcon /> : <WayMark kind={kind} />,
    name: kind === 'hinto' ? minutes(seconds) : '',
  }));

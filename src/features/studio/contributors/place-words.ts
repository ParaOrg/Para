import type { WayPoint } from './along-the-way';
import { kilometres, manilaClock, minutes } from './contribution-format';
import { wayWords, type PlaceOf } from './way-words';
import type { Contribution } from '../data/contributions-read';

interface PlaceWords {
  /** The place, or what happened where no place is known. */
  title: string;
  /** What happened there, when, and how far into the recording. */
  facts: string;
  /** The contributor's own words on a stop they flagged; null for what they are never asked about. */
  note: string | null;
}

const HAPPENED = { start: 'Started', flag: 'Flagged', end: 'Ended' } as const;

/** What a place's card says (5457:8892). `alongM` is null where the trail does not tell how far. */
export function placeWords(
  c: Contribution,
  place: WayPoint,
  placeOf: PlaceOf,
  alongM: number | null,
): PlaceWords {
  const { kind, time, note, seconds } = place;
  const title = kind === 'hinto' ? (placeOf(place) ?? 'Hinto') : wayWords(c, place, placeOf).title;
  const happened = kind === 'hinto' ? `Hinto, ${minutes(seconds)},` : HAPPENED[kind];
  const along = alongM === null || kind === 'start' ? [] : [`${kilometres(alongM)} along`];
  return {
    title,
    facts: [`${happened} at ${manilaClock(time)}`, ...along].join(' · '),
    note: kind === 'flag' ? (note === null ? 'No note' : `“${note}”`) : null,
  };
}

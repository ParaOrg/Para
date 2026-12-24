import { CUT_WORDS, isCutAtLimit, type WayPoint } from './along-the-way';
import { manilaClock, minutes } from './contribution-format';
import type { Contribution } from '../data/contributions-read';

/** Names a place on a trail by Para's hotspots; null while they are not read. */
export type PlaceOf = (point: WayPoint) => string | null;

/** What an end is called: its contributor's own name for it, else the place Para knows there. */
export function endName(c: Contribution, point: WayPoint, placeOf: PlaceOf): string | null {
  return (point.kind === 'start' ? c.startName : c.endName) || placeOf(point);
}

interface WayWords {
  title: string;
  detail: string;
}

/** What a row along the way says: the place or what happened, then when, and what goes with it. */
export function wayWords(c: Contribution, point: WayPoint, placeOf: PlaceOf): WayWords {
  const time = manilaClock(point.time);
  switch (point.kind) {
    case 'start':
      return {
        title: endName(c, point, placeOf) ?? 'Start',
        detail: `${time} · ${point.mode === 'walk' ? 'Lakad' : 'Sakay'}`,
      };
    case 'flag':
      return {
        title: placeOf(point) ?? 'Flagged stop',
        detail: `${time} · ${point.note === null ? 'No note' : `“${point.note}”`}`,
      };
    case 'hinto': {
      const place = placeOf(point);
      return {
        title: `Hinto, ${minutes(point.seconds)}`,
        detail: place === null ? time : `${time} · ${place}`,
      };
    }
    case 'end':
      return {
        title: isCutAtLimit(c) ? CUT_WORDS : (endName(c, point, placeOf) ?? 'End'),
        detail: time,
      };
  }
}

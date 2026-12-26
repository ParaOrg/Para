import type { UploadNames } from './contribution-start';
import type { WayPoint } from '../along-the-way';

/** "the walk, the fare and the times". */
export const inWords = (things: readonly string[]): string =>
  things.length < 2
    ? things.join('')
    : `${things.slice(0, -1).join(', ')} and ${things.slice(-1).join('')}`;

const counted = (count: number, one: string): string[] =>
  count === 0 ? [] : [`${count} ${one}${count === 1 ? '' : 's'}`];

/** What came with the line. After a reload only the line is known to have: its names are not kept. */
export function cameAlong(names: UploadNames | null, ride: string | null): string {
  const given = names ? [names.start, names.end].filter(Boolean).length : 0;
  const ends = given === 0 ? [] : [given === 2 ? 'its two ends' : 'the name of one end'];
  return inWords(['The line', ...ends, ...(ride === null ? [] : ['the ride'])]);
}

/** "2 flagged stops and 1 hinto"; empty for none. */
export const marksInWords = (marks: readonly WayPoint[]): string =>
  inWords([
    ...counted(marks.filter(({ kind }) => kind === 'flag').length, 'flagged stop'),
    ...counted(marks.filter(({ kind }) => kind === 'hinto').length, 'hinto'),
  ]);

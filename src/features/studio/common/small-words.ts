/** What a sheet's small bar says: what it is, and one line of what it holds. */
export interface SmallWords {
  title: string;
  line: string;
}

/** "1 route", "3 routes". */
export const counted = (count: number, thing: string): string =>
  `${count} ${thing}${count === 1 ? '' : 's'}`;

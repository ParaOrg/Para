import type { UsageNote } from '../../../src/shared/lib/usage-note-schema';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Manila keeps UTC+8 all year: no daylight saving. */
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
/** How old an app's unsent note may be: it keeps none longer. */
const MAX_DAYS_BACK = 30;

/** The day in Manila, `daysBack` days before the one `now` falls on, as YYYY-MM-DD. */
const manilaDay = (now: number, daysBack: number): string =>
  new Date(now + MANILA_OFFSET_MS - daysBack * DAY_MS).toISOString().slice(0, 10);

/**
 * Whether a note's day can be counted: the app's is over, and at most 30 days back; the website's is
 * today or yesterday, for a page left just after midnight. Days written this way sort as text.
 */
export function isCountableDay({ source, day }: UsageNote, now: number): boolean {
  if (source === 'website') return day === manilaDay(now, 0) || day === manilaDay(now, 1);
  return day >= manilaDay(now, MAX_DAYS_BACK) && day < manilaDay(now, 0);
}

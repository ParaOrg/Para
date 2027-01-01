const DAY_MS = 24 * 60 * 60 * 1000;
/** Manila keeps UTC+8 all year: no daylight saving. */
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

/** The day in Manila, `daysBack` days before the one `now` falls on, as YYYY-MM-DD. */
export function manilaDay(now: number, daysBack = 0): string {
  return new Date(now + MANILA_OFFSET_MS - daysBack * DAY_MS).toISOString().slice(0, 10);
}

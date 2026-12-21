/*
 * The OSM routes page's days. A day is a Manila date as YYYY-MM-DD, the index's own last_edit
 * (scripts/osm-routes/osm-route-file.mjs, manilaDate): strings that sort as the days do. Dates
 * read "28 Nov 2026" everywhere on the page.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** Manila keeps UTC+8 all year. */
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether a string is a real day, YYYY-MM-DD. */
export function isDay(text: string): boolean {
  const match = DAY_PATTERN.exec(text);
  if (!match) return false;
  const at = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(text);
}

/** The Manila day a moment falls on. */
export function manilaDayOf(at: Date): string {
  return new Date(at.getTime() + MANILA_OFFSET_MS).toISOString().slice(0, 10);
}

/** The Manila day of an ISO timestamp, or '' when it is no time. */
export function manilaDayOfTimestamp(timestamp: string): string {
  const at = Date.parse(timestamp);
  return Number.isNaN(at) ? '' : manilaDayOf(new Date(at));
}

/** The day `count` days after (or, negative, before) a day. */
export function addDays(day: string, count: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);
}

/** "28 Nov 2026"; a day that is no day reads as given. */
export function formatDay(day: string): string {
  const match = DAY_PATTERN.exec(day);
  if (!match) return day;
  const [, year, month, date] = match;
  return `${Number(date)} ${MONTHS[Number(month) - 1] ?? month} ${year}`;
}

/** "November 2026", for a day in that month. */
export function formatMonth(day: string): string {
  const match = DAY_PATTERN.exec(day);
  if (!match) return day;
  const [, year, month] = match;
  return `${MONTH_NAMES[Number(month) - 1] ?? month} ${year}`;
}

/**
 * The month a day is in, as weeks from Sunday: each slot the day it holds, or null before the
 * first and after the last. The date popover's grid.
 */
export function monthWeeks(day: string): (string | null)[][] {
  const first = `${day.slice(0, 8)}01`;
  const lead = new Date(`${first}T00:00:00Z`).getUTCDay();
  const slots: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let next = first; next.slice(0, 7) === first.slice(0, 7); next = addDays(next, 1)) {
    slots.push(next);
  }
  while (slots.length % 7 !== 0) slots.push(null);
  return Array.from({ length: slots.length / 7 }, (_, week) => slots.slice(week * 7, week * 7 + 7));
}

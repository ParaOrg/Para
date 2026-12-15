const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A release's day as a commuter reads it, "11 Dec 2026", from its YYYY-MM-DD. Read from the
 * string, not through a Date, so no time zone moves it a day; spelled by hand so every browser
 * agrees. Anything else is shown as it is.
 */
export function releaseDay(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const month = match ? MONTHS[Number(match[2]) - 1] : undefined;
  if (!match || month === undefined) return date;
  return `${Number(match[3])} ${month} ${match[1]}`;
}

/**
 * A release's time as a commuter reads it, "2:12 PM", from its 24-hour HH:MM. Already Manila's
 * (whats-new-schema.ts), so read from the string, never through the phone's own zone. Anything
 * else is shown as it is.
 */
export function releaseTime(time: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  const hour = Number(match?.[1]);
  if (!match || hour > 23 || Number(match[2]) > 59) return time;
  return `${hour % 12 === 0 ? 12 : hour % 12}:${match[2]} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** A release's day and time, "15 Dec 2026, 2:12 PM"; the day alone when it has no time. */
export function releaseMoment(date: string, time: string): string {
  return time ? `${releaseDay(date)}, ${releaseTime(time)}` : releaseDay(date);
}

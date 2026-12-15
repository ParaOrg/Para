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

import type { UsageNote } from '../../../src/shared/lib/usage-note-schema';
import { manilaDay } from '../../../src/shared/utils/manila-day';

/** How old an app's unsent note may be: it keeps none longer. */
const MAX_DAYS_BACK = 30;

/**
 * Whether a note's day can be counted: the app's is over, and at most 30 days back; the website's is
 * today or yesterday, for a page left just after midnight. Days written this way sort as text.
 */
export function isCountableDay({ source, day }: UsageNote, now: number): boolean {
  if (source === 'website') return day === manilaDay(now, 0) || day === manilaDay(now, 1);
  return day >= manilaDay(now, MAX_DAYS_BACK) && day < manilaDay(now, 0);
}

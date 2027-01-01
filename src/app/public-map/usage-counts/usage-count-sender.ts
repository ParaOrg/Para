import type { UsageNote } from '@/shared/lib/usage-note-schema';
import { manilaDay } from '@/shared/utils/manila-day';

import type { UsageCounts } from './visit-counts';

/**
 * Makes this visit's notes and sends them to Para's Worker (docs/adr/0024): the second half of
 * usage-counts.ts, in a chunk of its own. A note holds the fields below and no others.
 */

const ADDRESS = '/api/counts';
/** A phone hides the page each time another app is opened: a visit's later notes stop here. */
const SENDS_MAX = 10;

let sends = 0;

/** Sends what is new as one note, if there is any. The visit's first says the page was opened. */
export function sendCounts(counts: UsageCounts): void {
  const { trips, tripsShort, searches, searchesNone, nearEmpty, mapLoad } = counts;
  const isFirst = sends === 0;
  const isNew = trips + tripsShort + searches + nearEmpty > 0 || mapLoad !== null;
  if (sends >= SENDS_MAX || !(isFirst || isNew)) return;
  sends += 1;
  const note: UsageNote = {
    schema: 1,
    source: 'website',
    day: manilaDay(Date.now()),
    version: __PARA_BUILD__,
    opens: isFirst ? 1 : 0,
    trips,
    tripsShort,
    searches,
    searchesNone,
    nearEmpty,
    ...(mapLoad && { mapLoad }),
  };
  try {
    navigator.sendBeacon(ADDRESS, JSON.stringify(note));
  } catch {
    // No beacon in this browser. The note is dropped: a count is never worth a second try.
  }
}

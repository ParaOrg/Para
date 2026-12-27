import { scrubMessage } from '@/shared/utils/error-scrub';
import { isForeignError, scrubStack } from '@/shared/utils/error-stack';

import { nextBatch } from './error-report-batch';
import { deviceClass } from './error-report-device';
import type { ErrorNote } from './error-report-schema';
import type { ErrorPage, RawFailure } from './error-reports';

/**
 * Scrubs what failed on a page and sends it to Para's Worker (docs/adr/0020): the second half of
 * error-reports.ts, in a chunk of its own. A failure is scrubbed as it arrives, before it is queued,
 * and a note is made here and nowhere else, of the fields below: of the page's address it holds
 * nothing (the origin is read only to know this site's own scripts in a stack), and nothing of its
 * storage. Nothing is kept between visits, and what can't be sent is dropped.
 */

const ADDRESS = '/api/errors';
/** An error's name as code writes one. Narrower than the Worker's: with dots or digits it may be an id. */
const PLAIN_NAME = /^[A-Za-z_$]{1,40}$/;
const COUNT_MAX = 50;
const SECONDS_A_DAY = 86_400;
/** The most different notes, and the most sends, of one visit. */
const NOTES_MAX = 10;
const SENDS_MAX = 3;
const SEND_AFTER_MS = 5000;

async function post(body: string): Promise<void> {
  try {
    if (navigator.sendBeacon(ADDRESS, body)) return;
  } catch {
    // No beacon in this browser: the request below takes its place.
  }
  try {
    await fetch(ADDRESS, { method: 'POST', body, keepalive: true });
  } catch {
    // No signal, most likely. A report that can't be sent is dropped, never reported itself.
  }
}

/** Queues `waiting`, and returns what takes each failure after them. */
export function startSending(
  page: ErrorPage,
  waiting: readonly RawFailure[],
): (failure: RawFailure) => void {
  const device = deviceClass();
  const seen = new Map<string, ErrorNote>();
  let unsent: ErrorNote[] = [];
  let sends = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const sendNext = () => {
    clearTimeout(timer);
    timer = undefined;
    if (unsent.length === 0 || sends >= SENDS_MAX) return;
    const batch = nextBatch(unsent);
    unsent = unsent.slice(batch.length);
    sends += 1;
    void post(JSON.stringify({ notes: batch }));
    if (unsent.length > 0) timer = setTimeout(sendNext, SEND_AFTER_MS);
  };

  /** The page may never come back, so all that waits goes now. */
  const sendAll = () => {
    while (unsent.length > 0 && sends < SENDS_MAX) sendNext();
  };

  const add = ({ kind, name, message, stack, count, firstAfterS }: RawFailure) => {
    if (isForeignError(message, stack)) return;
    const { origin } = window.location;
    const safeName = PLAIN_NAME.test(name) ? name : 'Error';
    const safeMessage = scrubMessage(message, origin);
    const key = `${kind} ${safeName} ${safeMessage}`;
    const known = seen.get(key);
    if (known) {
      // Once sent, a note isn't sent again: a visit is one report of it.
      known.count = Math.min(known.count + count, COUNT_MAX);
      return;
    }
    if (seen.size >= NOTES_MAX) return;
    const note: ErrorNote = {
      page,
      kind,
      name: safeName,
      message: safeMessage,
      stack: scrubStack(stack, origin),
      build: __PARA_BUILD__,
      count: Math.min(count, COUNT_MAX),
      firstAfterS: Math.min(firstAfterS, SECONDS_A_DAY),
      device,
    };
    seen.set(key, note);
    unsent.push(note);
    timer ??= setTimeout(sendNext, SEND_AFTER_MS);
  };

  waiting.forEach(add);
  const sendIfHidden = () => {
    if (document.visibilityState === 'hidden') sendAll();
  };
  sendIfHidden();
  document.addEventListener('visibilitychange', sendIfHidden);
  window.addEventListener('pagehide', sendAll);
  return add;
}

import { reportChannelOf } from '@/shared/config/report-channel';

import type { ErrorNote } from './error-report-schema';

/**
 * Hears what fails on a page and hands it to the sender (error-report-sender.ts), which scrubs it and
 * sends Para an anonymous error report (docs/adr/0020). Two chunks, for the weight: this one loads
 * with the page's first script and runs before the page's other code, so it hears an error thrown
 * while the rest loads; the sender is fetched once the page is idle, or at once if a failure waits.
 *
 * Until the sender is here, what failed waits in this page's memory as it was caught. Nothing raw is
 * sent, stored or logged, and only the hostname is read of the page's address.
 *
 * What this can't hear:
 * - A first script, or a chunk it imports, that never loads: no code of the page runs, this included.
 * - A failure on a page closed before the sender came.
 * - Any failure of a visit whose sender can't be fetched: with no signal, or after a release that took
 *   the page's old chunks away. What waits is dropped, and nothing more is heard.
 */

export type ErrorPage = ErrorNote['page'];
export type ErrorKind = ErrorNote['kind'];

/** A failure as it was caught, not scrubbed: only the sender may read it. */
export interface RawFailure {
  kind: ErrorKind;
  name: string;
  message: string;
  stack: string;
  /** How many times it happened while it waited. */
  count: number;
  /** Seconds from the page's opening to the first time. */
  firstAfterS: number;
}

type SendFailure = (failure: RawFailure) => void;

interface ErrorReportSender {
  startSending: (page: ErrorPage, waiting: readonly RawFailure[]) => SendFailure;
}

/** The most different failures kept while the sender is fetched. */
const WAITING_MAX = 10;
/** How long after the page has loaded the sender is fetched, where the browser can't say it is idle. */
const IDLE_MS = 2000;

/** Off on a development server, and on any host with no channel: a local one, the old address. */
let isOn =
  !import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  reportChannelOf(window.location.hostname) !== null;
let waiting: RawFailure[] = [];
let send: SendFailure | null = null;
let fetchSender: (() => void) | null = null;

/** One of an error's words, whatever was thrown: a rejection may hold anything. */
function wordOf(error: unknown, key: 'name' | 'message' | 'stack'): string {
  const word: unknown = Reflect.get(Object(error), key);
  return typeof word === 'string' ? word : '';
}

/** Reports `error`, if this page reports at all. It never throws. */
export function reportError(error: unknown, kind: ErrorKind): void {
  if (!isOn) return;
  try {
    const failure: RawFailure = {
      kind,
      name: wordOf(error, 'name'),
      message: typeof error === 'string' ? error : wordOf(error, 'message'),
      stack: wordOf(error, 'stack'),
      count: 1,
      firstAfterS: Math.round(performance.now() / 1000),
    };
    if (send) {
      send(failure);
      return;
    }
    const same = waiting.find(
      ({ kind: k, name, message }) =>
        k === kind && name === failure.name && message === failure.message,
    );
    if (same) same.count += 1;
    else if (waiting.length < WAITING_MAX) waiting.push(failure);
    fetchSender?.();
  } catch {
    // An error whose own words throw when read. Reporting that could go round for ever.
  }
}

if (isOn) {
  window.addEventListener('error', ({ error, message }) => {
    reportError(error ?? message, 'error');
  });
  window.addEventListener('unhandledrejection', ({ reason }) => {
    reportError(reason, 'rejection');
  });
  // A chunk fetched on demand that is gone, as after a release. Vite's own handling goes on.
  window.addEventListener('vite:preloadError', ({ payload }) => {
    reportError(payload, 'preload');
  });
}

/**
 * Names the page and lets the sender be fetched. A page that never calls this (the contributor page)
 * sends nothing.
 */
export function startErrorReports(
  page: ErrorPage,
  loadSender: () => Promise<ErrorReportSender> = () => import('./error-report-sender'),
): void {
  if (!isOn || fetchSender) return;
  let isFetching = false;
  const fetchOnce = () => {
    if (isFetching) return;
    isFetching = true;
    loadSender()
      .then(({ startSending }) => {
        send = startSending(page, waiting);
        waiting = [];
      })
      .catch(() => {
        // Off for the rest of the visit. Vite has just told the listener above that this chunk
        // failed: that goes with the rest of what waits, so the reporter never reports itself.
        isOn = false;
        waiting = [];
      });
  };
  fetchSender = fetchOnce;
  if (waiting.length > 0) fetchOnce();
  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(fetchOnce);
    else setTimeout(fetchOnce, IDLE_MS);
  });
}

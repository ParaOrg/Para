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

/**
 * The usage counts' sender (docs/adr/0024): a visit not counted is not worth a report. Safari's error
 * names no file, so there its loss is reported as any chunk's.
 */
const UNREPORTED_CHUNK = /usage-count-sender/;

/** What a browser writes for an error it doesn't hand over. Else it may quote a thrown string. */
const BROWSER_WORDS = /^(?:Uncaught )?(?:\w*Error: |Script error|ResizeObserver loop)/;

const text = (word: unknown): string => (typeof word === 'string' ? word : '');

/**
 * The words of what was thrown. Only an Error's are read: a rejection may hold anything, a place or a
 * person's row, and of that the type alone is told. An Error of another frame counts as none.
 */
function wordsOf(thrown: unknown, said: string): Pick<RawFailure, 'name' | 'message' | 'stack'> {
  if (thrown instanceof Error) {
    return { name: text(thrown.name), message: text(thrown.message), stack: text(thrown.stack) };
  }
  const type = thrown === null ? 'null' : typeof thrown;
  const isSaid = (thrown ?? null) === null && BROWSER_WORDS.test(said);
  return { name: 'Error', message: isSaid ? said : `not an Error: ${type}`, stack: '' };
}

/** `said` is the browser's own message, for a failure it tells of without its error. */
function hear(thrown: unknown, kind: ErrorKind, said = ''): void {
  if (!isOn) return;
  try {
    const failure: RawFailure = {
      kind,
      ...wordsOf(thrown, said),
      count: 1,
      firstAfterS: Math.round(performance.now() / 1000),
    };
    if (send) {
      send(failure);
      return;
    }
    const { name, message } = failure;
    const same = waiting.find((w) => w.kind === kind && w.name === name && w.message === message);
    if (same) same.count += 1;
    else if (waiting.length < WAITING_MAX) waiting.push(failure);
    fetchSender?.();
  } catch {
    // An error whose own words throw when read. Reporting that could go round for ever.
  }
}

/** Reports `error`, if this page reports at all. It never throws. */
export function reportError(error: unknown, kind: ErrorKind): void {
  hear(error, kind);
}

if (isOn) {
  window.addEventListener('error', ({ error, message }) => {
    hear(error, 'error', message);
  });
  window.addEventListener('unhandledrejection', ({ reason }) => {
    hear(reason, 'rejection');
  });
  // A chunk fetched on demand that is gone, as after a release. Vite's own handling goes on.
  window.addEventListener('vite:preloadError', ({ payload }) => {
    if (!UNREPORTED_CHUNK.test(payload.message)) hear(payload, 'preload');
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

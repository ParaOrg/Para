import { browserFamily, isBot } from './browser-family';
import { errorPoint } from './error-point';
import type { ErrorPoint } from './error-point';
import type { ReportChannel } from '../../../src/shared/config/report-channel';
import { errorReportBatchSchema } from '../../../src/shared/lib/error-report-schema';
import type { ErrorNote } from '../../../src/shared/lib/error-report-schema';
import { scrubMessage } from '../../../src/shared/utils/error-scrub';
import { isForeignError, scrubStack } from '../../../src/shared/utils/error-stack';

/**
 * POST /api/errors: the anonymous reports a page sends when something fails (docs/adr/0020).
 * Checked in order, cheapest first: the method, the host's channel, the type, the sender's site,
 * bots, the two rate limits, the size and the shape. Then each note is scrubbed again and written.
 * Anyone can send one, so nothing in it is trusted. Nothing here logs the body, the user-agent, the
 * cookies or the address, and the page is told nothing but a status.
 */

export interface ErrorsDeps {
  /** The channel a host's reports are kept under, or null where none are. */
  channelOf: (hostname: string) => ReportChannel | null;
  /** Whether this sender may send now, and whether everyone together may (Workers Rate Limiting). */
  isAllowed: () => Promise<boolean>;
  isAllAllowed: () => Promise<boolean>;
  /** Writes one row to Analytics Engine. */
  write: (point: ErrorPoint) => void;
}

/** The page packs its batches under this (src/shared/lib, ticket 03). */
export const MAX_ERRORS_BYTES = 8192;

const TYPES: readonly string[] = ['text/plain', 'application/json'];

const answer = (status: number, headers: Record<string, string> = {}): Response =>
  new Response(null, { status, headers: { 'cache-control': 'no-store', ...headers } });

/** The answer to a report, kept or not: the page can do nothing with the difference. */
export const errorsTaken = (): Response => answer(204);

/**
 * The body as text, or null once it passes the limit: read a piece at a time, since a body may name
 * no size, and dropped there, so a sender can't have the Worker read more.
 */
async function readBody(request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_ERRORS_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** The notes in the body, or the status that refuses it. */
async function readNotes(request: Request): Promise<ErrorNote[] | 400 | 413> {
  if (Number(request.headers.get('content-length') ?? '0') > MAX_ERRORS_BYTES) return 413;
  const text = await readBody(request);
  if (text === null) return 413;
  try {
    const body: unknown = JSON.parse(text);
    const parsed = errorReportBatchSchema.safeParse(body);
    return parsed.success ? parsed.data.notes : 400;
  } catch {
    // Not JSON: the sender's mistake, answered as any other wrong shape.
    return 400;
  }
}

const scrubbed = (note: ErrorNote, ownOrigin: string): ErrorNote => ({
  ...note,
  message: scrubMessage(note.message, ownOrigin),
  stack: scrubStack(note.stack ?? '', ownOrigin),
});

async function answerErrors(request: Request, deps: ErrorsDeps): Promise<Response> {
  if (request.method !== 'POST') return answer(405, { allow: 'POST' });
  const { hostname, origin } = new URL(request.url);
  const channel = deps.channelOf(hostname);
  if (!channel) return errorsTaken();
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!TYPES.includes(type)) return answer(415);
  // Browsers set this and pages can't, so no other site's page can post through a commuter's.
  if ((request.headers.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin') {
    return answer(403);
  }
  const userAgent = request.headers.get('user-agent') ?? '';
  if (isBot(userAgent)) return errorsTaken();
  if (!(await deps.isAllowed()) || !(await deps.isAllAllowed())) {
    return answer(429, { 'retry-after': '60' });
  }
  const notes = await readNotes(request);
  if (typeof notes === 'number') return answer(notes);
  const family = browserFamily(userAgent);
  for (const note of notes) {
    if (isForeignError(note.message, note.stack)) continue;
    // Waited for: a hash takes far less than a millisecond, and its failure is then caught below.
    deps.write(await errorPoint(channel, scrubbed(note, origin), family));
  }
  return errorsTaken();
}

export async function handleErrors(request: Request, deps: ErrorsDeps): Promise<Response> {
  try {
    return await answerErrors(request, deps);
  } catch {
    // A fixed line: what was thrown can carry the report's text, so it is not logged.
    console.error('errors: a report was not kept');
    return errorsTaken();
  }
}

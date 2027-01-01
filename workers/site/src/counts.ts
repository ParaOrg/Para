import { readBoundedText } from './bounded-body';
import { isBot } from './browser-family';
import { isCountableDay } from './count-day';
import { countPoint } from './count-point';
import type { CountPoint } from './count-point';
import type { ReportChannel } from '../../../src/shared/config/report-channel';
import { usageNoteSchema } from '../../../src/shared/lib/usage-note-schema';
import type { UsageNote } from '../../../src/shared/lib/usage-note-schema';

/**
 * POST /api/counts: the anonymous usage counts the apps and the public map send (docs/adr/0024).
 * Checked in order, cheapest first, as /api/errors is (errors.ts): the method, the host's channel,
 * the type, the sender's site, bots, the two rate limits, the size, the shape and the day. Anyone can
 * send one. Nothing here logs the body, the user-agent or the address, and none of them is written:
 * a row holds the schema's fields alone.
 */

export interface CountsDeps {
  /** The channel a host's counts are kept under, or null where none are. */
  channelOf: (hostname: string) => ReportChannel | null;
  /** Whether this sender may send now, and whether everyone together may (Workers Rate Limiting). */
  isAllowed: () => Promise<boolean>;
  isAllAllowed: () => Promise<boolean>;
  /** The time, in milliseconds: a note's day is checked against it. */
  now: () => number;
  /** Writes one row to Analytics Engine. */
  write: (point: CountPoint) => void;
}

export const MAX_COUNTS_BYTES = 1024;

const TYPES: readonly string[] = ['text/plain', 'application/json'];

const answer = (status: number, headers: Record<string, string> = {}): Response =>
  new Response(null, { status, headers: { 'cache-control': 'no-store', ...headers } });

/** The answer to a note, kept or not. An app deletes the note on it. */
export const countsTaken = (): Response => answer(204);

/** The note in the body, or the status that refuses it. */
async function readNote(request: Request, now: number): Promise<UsageNote | 400 | 413> {
  const text = await readBoundedText(request, MAX_COUNTS_BYTES);
  if (text === null) return 413;
  try {
    const body: unknown = JSON.parse(text);
    const parsed = usageNoteSchema.safeParse(body);
    return parsed.success && isCountableDay(parsed.data, now) ? parsed.data : 400;
  } catch {
    // Not JSON: the sender's mistake, answered as any other wrong shape.
    return 400;
  }
}

async function answerCounts(request: Request, deps: CountsDeps): Promise<Response> {
  if (request.method !== 'POST') return answer(405, { allow: 'POST' });
  const channel = deps.channelOf(new URL(request.url).hostname);
  if (!channel) return countsTaken();
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!TYPES.includes(type)) return answer(415);
  // Browsers set this and pages can't, so no other site's page can post through a commuter's.
  if ((request.headers.get('sec-fetch-site') ?? 'same-origin') !== 'same-origin') {
    return answer(403);
  }
  if (isBot(request.headers.get('user-agent') ?? '')) return countsTaken();
  if (!(await deps.isAllowed()) || !(await deps.isAllAllowed())) {
    return answer(429, { 'retry-after': '60' });
  }
  const note = await readNote(request, deps.now());
  if (typeof note === 'number') return answer(note);
  deps.write(countPoint(channel, note));
  return countsTaken();
}

export async function handleCounts(request: Request, deps: CountsDeps): Promise<Response> {
  try {
    return await answerCounts(request, deps);
  } catch {
    // A fixed line: what was thrown is not logged, so nothing of the note or its sender is.
    console.error('counts: a note was not kept');
    return countsTaken();
  }
}

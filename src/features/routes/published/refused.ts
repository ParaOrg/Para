/*
 * What the page does when a server answers 429: this address asked for too much in a minute
 * (workers/tiles/src/rate-limit.ts). A phone shares its address with others on its mobile network,
 * so a commuter may be refused for a crowd: the page keeps what it has and asks again later.
 */

/** The servers' own wait, a minute, where the answer's cannot be read (a tile's, from another host). */
const WAIT_MS = 60_000;
/** No longer than this, whatever the answer says. */
const LONGEST_WAIT_MS = 5 * 60_000;
/** Phones refused together do not come back together: each adds up to this. */
const SPREAD_MS = 15_000;

/** How long to wait before asking again: the answer's `Retry-After`, in seconds, or a minute. */
export function waitAfterRefusal(retryAfter: string | null = null): number {
  const asked = Number(retryAfter) * 1000;
  return Math.min(asked > 0 ? asked : WAIT_MS, LONGEST_WAIT_MS) + Math.random() * SPREAD_MS;
}

/** A read the server refused, and how long to wait before the next. */
export class RefusedRead extends Error {
  readonly waitMs: number;

  constructor(message: string, waitMs: number) {
    super(message);
    this.waitMs = waitMs;
  }
}

/** The error for an answer that is not ok: a RefusedRead for a 429. */
export function failedRead(url: string, { status, headers }: Response): Error {
  const message = `${url}: HTTP ${status}`;
  return status === 429
    ? new RefusedRead(message, waitAfterRefusal(headers.get('retry-after')))
    : new Error(message);
}

/**
 * `url` fetched, and again after each refusal until it is answered: for a file the map draws when it
 * comes and that nobody waits on.
 */
export async function fetchPatiently(url: string): Promise<Response> {
  const response = await fetch(url);
  if (response.status !== 429) return response;
  const waitMs = waitAfterRefusal(response.headers.get('retry-after'));
  await new Promise((done) => setTimeout(done, waitMs));
  return fetchPatiently(url);
}

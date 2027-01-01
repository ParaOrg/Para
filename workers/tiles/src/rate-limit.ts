// One address's limit on a Worker's requests, for the tiles and for the site's /data/
// (workers/site/src/index.ts imports this file). The numbers are in each wrangler.jsonc.

/** A Workers Rate Limiting binding (wrangler.jsonc, `ratelimits`). */
export interface RateLimit {
  limit: (options: { key: string }) => Promise<{ success: boolean }>;
}

/** The limits' window, in seconds: each binding's `period`. */
export const RETRY_AFTER_S = 60;

/**
 * The caller, for the limit's key: an IPv4 address as it is, and an IPv6 one's first half, its
 * /64, since one phone or server holds a whole /64 and may use a new address for every request.
 * Handed to Cloudflare's limiter, in memory, and nowhere else: never stored, never logged (Q196).
 */
export function callerKey(request: Request): string {
  const address = request.headers.get('cf-connecting-ip') ?? 'unknown';
  if (!address.includes(':')) return address;
  const [head = '', tail = ''] = address.toLowerCase().split('::');
  const before = head.split(':').filter(Boolean);
  const after = tail.split(':').filter(Boolean);
  const zeros = address.includes('::') ? Math.max(0, 8 - before.length - after.length) : 0;
  const groups = [...before, ...Array<string>(zeros).fill('0'), ...after];
  return groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ''))
    .join(':');
}

/**
 * Whether this caller is past `limit`. With no binding, or when the limiter fails, nobody is: the
 * map comes before its guard.
 */
export async function isOverLimit(
  limit: RateLimit | undefined,
  request: Request,
): Promise<boolean> {
  if (!limit) return false;
  try {
    return !(await limit.limit({ key: callerKey(request) })).success;
  } catch {
    // A fixed line: nothing of the caller is logged.
    console.error('rate limit: the limiter did not answer');
    return false;
  }
}

/** The answer past the limit. Never cached: it is about the caller, not the file. */
export function tooManyRequests(): Response {
  return new Response('Too many requests. Try again in a minute.', {
    status: 429,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'Retry-After': String(RETRY_AFTER_S),
    },
  });
}

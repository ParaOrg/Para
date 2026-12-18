/**
 * What every /api/* address that takes a body asks of it: a POST of JSON, of a bounded size. The
 * body is read here, its bytes counted as they arrive, and parsed; the caller checks its shape
 * with the page's own schema.
 */

const NO_STORE = { 'cache-control': 'no-store' };

/** A JSON answer that no cache keeps. */
export const jsonAnswer = (
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...NO_STORE, ...headers },
  });

/** An answer with no body (405, 413, 415), which no cache keeps either. */
export const emptyAnswer = (status: number, headers: Record<string, string> = {}): Response =>
  new Response(null, { status, headers: { ...NO_STORE, ...headers } });

/** Turns away anything but a POST of JSON: 405 or 415. Null when the request is one. */
export function refuseUnlessJsonPost(request: Request): Response | null {
  if (request.method !== 'POST') return emptyAnswer(405, { allow: 'POST' });
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) {
    return emptyAnswer(415);
  }
  return null;
}

export type JsonBody = { body: unknown } | { refused: 'too_large' | 'not_json' };

/**
 * The body's bytes, or null once they pass `maxBytes`. A sender that says nothing of its length,
 * or says less than it sends, is stopped there: the rest is never read into memory.
 */
async function bytesUpTo(request: Request, maxBytes: number): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** The body parsed, or why not: larger than `maxBytes` (said or found), or not JSON. */
export async function readJsonBody(request: Request, maxBytes: number): Promise<JsonBody> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > maxBytes) return { refused: 'too_large' };
  const bytes = await bytesUpTo(request, maxBytes);
  if (!bytes) return { refused: 'too_large' };
  try {
    return { body: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    // Not JSON: the caller answers bad_request.
    return { refused: 'not_json' };
  }
}

/** The bearer token of an Authorization header, or null when there is none. */
export function bearerTokenOf(request: Request): string | null {
  const match = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  return match?.[1] ?? null;
}

/**
 * A limiter's verdict, or null when it threw: a limiter out of reach is the caller's 503, never
 * an unhandled 500 and never a pass.
 */
export async function limiterVerdict(isAllowed: () => Promise<boolean>): Promise<boolean | null> {
  try {
    return await isAllowed();
  } catch {
    console.error('a rate limiter did not answer');
    return null;
  }
}

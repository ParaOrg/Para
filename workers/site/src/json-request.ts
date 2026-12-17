/**
 * What every /api/* address that takes a body asks of it: a POST of JSON, of a bounded size. The
 * body is read as text and parsed here; the caller checks its shape with the page's own schema.
 */

/** Turns away anything but a POST of JSON: 405 or 415. Null when the request is one. */
export function refuseUnlessJsonPost(request: Request): Response | null {
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { allow: 'POST' } });
  }
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) {
    return new Response(null, { status: 415 });
  }
  return null;
}

export type JsonBody = { body: unknown } | { refused: 'too_large' | 'not_json' };

/** The body parsed, or why not: larger than `maxBytes` (said or found), or not JSON. */
export async function readJsonBody(request: Request, maxBytes: number): Promise<JsonBody> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > maxBytes) return { refused: 'too_large' };
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) return { refused: 'too_large' };
  try {
    return { body: JSON.parse(text) };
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

/** A JSON answer that no cache keeps. */
export const jsonAnswer = (
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });

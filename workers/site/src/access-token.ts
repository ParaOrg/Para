import * as z from 'zod/mini';

import type { SigningKeys } from './signing-keys';

/**
 * Checks a Supabase access token the way Supabase's own services do, with Web Crypto and the
 * project's public keys: an ES256 signature by a key in its set, issued by the project, not yet
 * expired, for a signed-in account (not an anonymous phone). The database then checks the
 * account and its session are still there (vote.cast_route_vote), which a token alone cannot say.
 */

/** Who a good token says is voting: the account and the sign-in it belongs to. */
export interface Voter {
  userId: string;
  sessionId: string;
}

/**
 * A voter, or why not. `expired` is a good token past its time, which a refresh renews.
 * `anonymous` is a good, current token that still says the phone is anonymous: a phone that has
 * just made its account holds one until its next refresh, so the page refreshes once on it.
 */
export type TokenCheck = { voter: Voter } | { refused: 'expired' | 'anonymous' | 'not_signed_in' };

export interface TokenRules {
  /** `<project>/auth/v1`, as Supabase Auth writes `iss`. */
  issuer: string;
  keys: SigningKeys;
  now?: () => number;
}

/**
 * A Supabase access token is a little over 1 kB, more with a large account record; past this it is
 * no token of Supabase's, and the signature is not worked out.
 */
const MAX_TOKEN_LENGTH = 16_384;

const headerSchema = z.object({ alg: z.string(), kid: z.optional(z.string()) });

const claimsSchema = z.looseObject({
  iss: z.string(),
  sub: z.uuid(),
  aud: z.union([z.string(), z.array(z.string())]),
  role: z.string(),
  exp: z.number(),
  session_id: z.uuid(),
  is_anonymous: z.optional(z.boolean()),
});

function bytesOf(base64url: string): Uint8Array<ArrayBuffer> | null {
  try {
    const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    // Not base64url: no token of Supabase's.
    return null;
  }
}

function jsonOf(base64url: string): unknown {
  const bytes = bytesOf(base64url);
  if (!bytes) return null;
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    // Not JSON: no token of Supabase's.
    return null;
  }
}

/** Whether `signature` is the key's ES256 signature of `signed`. False for a key Web Crypto refuses. */
async function isSignedBy(
  jwk: { x: string; y: string },
  signed: string,
  signature: Uint8Array<ArrayBuffer>,
): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey(
      'jwk',
      { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y },
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const data = new TextEncoder().encode(signed);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, data);
  } catch {
    // A malformed key or signature proves nothing: not signed.
    return false;
  }
}

/** Throws only when the project's keys cannot be read; every bad token is a refusal. */
export async function checkAccessToken(token: string, rules: TokenRules): Promise<TokenCheck> {
  const refused: TokenCheck = { refused: 'not_signed_in' };
  const [headerPart, claimsPart, signaturePart, ...rest] = token.split('.');
  if (token.length > MAX_TOKEN_LENGTH || rest.length || !headerPart || !claimsPart) return refused;
  const signature = bytesOf(signaturePart ?? '');
  // ES256 only: the legacy shared secret (HS256) is never accepted, nor `none`.
  const header = headerSchema.safeParse(jsonOf(headerPart));
  if (!signature || !header.success || header.data.alg !== 'ES256' || !header.data.kid) {
    return refused;
  }
  const jwk = await rules.keys.find(header.data.kid);
  if (!jwk || jwk.kty !== 'EC' || jwk.crv !== 'P-256' || !jwk.x || !jwk.y) return refused;
  const { x, y } = jwk;
  if (!(await isSignedBy({ x, y }, `${headerPart}.${claimsPart}`, signature))) return refused;

  const claims = claimsSchema.safeParse(jsonOf(claimsPart));
  if (!claims.success) return refused;
  const {
    iss,
    aud,
    role,
    exp,
    sub,
    session_id: sessionId,
    is_anonymous: isAnonymous,
  } = claims.data;
  const audiences = typeof aud === 'string' ? [aud] : aud;
  if (iss !== rules.issuer || role !== 'authenticated' || !audiences.includes('authenticated')) {
    return refused;
  }
  if (exp * 1000 <= (rules.now ?? Date.now)()) return { refused: 'expired' };
  if (isAnonymous === true) return { refused: 'anonymous' };
  return { voter: { userId: sub, sessionId } };
}

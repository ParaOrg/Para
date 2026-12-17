import * as z from 'zod/mini';

/*
 * The contributor page's session as the public map reads it to vote, and as /api/session/refresh
 * hands back a new one (docs/adr/0017-commuters-vote-on-a-route-when-signed-in.md). The public
 * page carries no Supabase client, so it reads what the contributor page's client stored on this
 * origin, and writes a refreshed session back in the same form, so that client goes on with it.
 */

/**
 * Where the contributor page's client keeps its session: CONTRIBUTOR_AUTH_KEY in
 * features/contribute/api/contribute-client.ts, which routes may not import. A unit check holds the
 * two equal.
 */
export const VOTER_SESSION_KEY = 'para.contributor-auth';

/**
 * No upper bound on a stored token: a session the page could not read back would be one it could
 * not hand on either, and the contributor page would be signed out for it.
 */
const tokenSchema = z.string().check(z.minLength(1));

/**
 * The session as Supabase Auth answers a refresh and as its client stores it. Loose: every field
 * the client keeps (the user's whole record among them) passes through, so writing it back loses
 * nothing the contributor page reads.
 */
export const voterSessionSchema = z.looseObject({
  access_token: tokenSchema,
  refresh_token: tokenSchema,
  token_type: z.string(),
  expires_in: z.number(),
  /** Seconds since 1970, as the client stores it. */
  expires_at: z.number(),
  user: z.looseObject({ id: z.string(), is_anonymous: z.optional(z.boolean()) }),
});
export type VoterSession = z.infer<typeof voterSessionSchema>;

/**
 * The least a refreshed session must hold to be worth storing: its two tokens. Supabase spends the
 * old refresh token as it answers, so a 200 is handed on with nothing else asked of it; refusing
 * it for a missing field would lose the only session the phone has left.
 */
export const refreshedSessionSchema = z.looseObject({
  access_token: tokenSchema,
  refresh_token: tokenSchema,
});
export type RefreshedSession = z.infer<typeof refreshedSessionSchema>;

/**
 * A refresh token's shape, checked before it is sent on: Supabase's are short, URL-safe strings.
 * Anything else is no token of Supabase's, and asking about it would spend Supabase Auth's per-
 * address limit, which every voter behind Cloudflare shares.
 */
const REFRESH_TOKEN_PATTERN = /^[A-Za-z0-9._~+/=-]{8,512}$/;

/** What the page sends to /api/session/refresh: the stored session's refresh token, nothing else. */
export const sessionRefreshSchema = z.object({
  refreshToken: z.string().check(z.regex(REFRESH_TOKEN_PATTERN)),
});
export type SessionRefresh = z.infer<typeof sessionRefreshSchema>;

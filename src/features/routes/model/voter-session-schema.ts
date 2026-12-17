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

const tokenSchema = z.string().check(z.minLength(1), z.maxLength(4096));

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

/** What the page sends to /api/session/refresh: the stored session's refresh token, nothing else. */
export const sessionRefreshSchema = z.object({ refreshToken: tokenSchema });
export type SessionRefresh = z.infer<typeof sessionRefreshSchema>;

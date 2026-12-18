import { checkAccessToken } from './access-token';
import { castRouteVote } from './cast-vote';
import { servePage } from './coming-soon';
import { handleReport } from './report';
import { handleSessionRefresh, refreshAtSupabase } from './session-refresh';
import { handleSignboard, SIGNBOARDS_PATH } from './signboards';
import type { BoardBucket } from './signboards';
import { signingKeys, type SigningKeys } from './signing-keys';
import { submitRouteReport } from './submit';
import { isTurnstileVerified } from './turnstile';
import { handleVote } from './vote';

/**
 * The site's Worker, `para`. wrangler.jsonc sends every address here first (run_worker_first):
 * /api/report is the route report, /api/vote a signed-in commuter's vote on a route and
 * /api/session/refresh renews that commuter's session (ADR 0017), on every host; /app/ redirects to
 * the map, the signboards are read from R2 (signboards.ts), and any other address is the built
 * file, with Coming soon in the map's place on the production site (coming-soon.ts).
 */

interface RateLimit {
  limit: (options: { key: string }) => Promise<{ success: boolean }>;
}

/** The slice of Cloudflare's runtime this Worker uses, so it bundles with no install step. */
interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  /** The Workers Rate Limiting bindings (wrangler.jsonc, `ratelimits`). A Preview has none. */
  REPORT_LIMIT: RateLimit;
  /** Votes by address, a loose guard; votes by account; refreshes by address, tighter. */
  VOTE_LIMIT?: RateLimit;
  VOTE_ACCOUNT_LIMIT?: RateLimit;
  REFRESH_LIMIT?: RateLimit;
  /** The published signboards' R2 bucket (wrangler.jsonc). Absent, boards come from dist/ alone. */
  SIGNBOARDS?: BoardBucket;
  /**
   * The reports' way to the database, as report_sender, encrypted and verified by Hyperdrive
   * (wrangler.jsonc, `hyperdrive`). Absent, as on a Preview, reports are unavailable.
   */
  REPORT_DB?: Hyperdrive;
  /** A secret the owner sets on the Worker; missing, reports are unavailable. */
  TURNSTILE_SECRET_KEY?: string;
  /**
   * The votes' way to the database, as vote_sender, encrypted and verified by Hyperdrive (ADR
   * 0017). The owner makes it; missing, as on a Preview, votes are unavailable.
   */
  VOTE_DB?: Hyperdrive;
  /** The project's address and publishable key, both public (wrangler.jsonc `vars`). */
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
}

/** A Hyperdrive binding (wrangler.jsonc, `hyperdrive`): the address the Worker connects to. */
interface Hyperdrive {
  connectionString: string;
}

interface ExecutionContext {
  waitUntil: (promise: Promise<unknown>) => void;
}

const codeAnswer = (status: number, code: string): Response =>
  new Response(JSON.stringify({ code }), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

/**
 * The download page that was at /app/ is gone; old links and the posters' QR codes land on the map.
 * A 302, not a 301: a browser keeps a 301 for good, and the address may hold a page again.
 */
const isRetiredDownloadPage = (pathname: string): boolean =>
  pathname === '/app' || pathname.startsWith('/app/');

/** The sender's address, for a rate limiter's key alone. */
const senderOf = (request: Request): string => request.headers.get('cf-connecting-ip') ?? 'unknown';

/**
 * The address is handed to Cloudflare's limiter, in memory, and nowhere else: never stored, never
 * logged (Q196). Votes and refreshes are counted apart, each by its own binding.
 */
const allowedBy = (limit: RateLimit, use: string, request: Request) => async () =>
  (await limit.limit({ key: `${use}:${senderOf(request)}` })).success;

/** This isolate's copy of the project's signing keys, read on first use. */
let held: { url: string; keys: SigningKeys } | null = null;
function keysOf(supabaseUrl: string): SigningKeys {
  const url = `${supabaseUrl}/auth/v1/.well-known/jwks.json`;
  if (held?.url !== url) held = { url, keys: signingKeys(url) };
  return held.keys;
}

function answerReport(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const { REPORT_DB: database, TURNSTILE_SECRET_KEY: turnstileSecret } = env;
  if (!database || !turnstileSecret) return Promise.resolve(codeAnswer(503, 'unavailable'));
  return handleReport(request, {
    isAllowed: async () => (await env.REPORT_LIMIT.limit({ key: senderOf(request) })).success,
    isVerified: (token) => isTurnstileVerified(turnstileSecret, token),
    submit: (report) =>
      submitRouteReport(database.connectionString, report, (promise) => ctx.waitUntil(promise)),
  });
}

function answerVote(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const { VOTE_DB: database, SUPABASE_URL: supabaseUrl } = env;
  const { VOTE_LIMIT: limit, VOTE_ACCOUNT_LIMIT: accountLimit } = env;
  if (!database || !supabaseUrl || !limit || !accountLimit) {
    return Promise.resolve(codeAnswer(503, 'unavailable'));
  }
  return handleVote(request, {
    isAllowed: allowedBy(limit, 'vote', request),
    // The account id is the limiter's key and nothing else: never stored here, never logged.
    isAccountAllowed: async (userId) => (await accountLimit.limit({ key: userId })).success,
    checkToken: (token) =>
      checkAccessToken(token, { issuer: `${supabaseUrl}/auth/v1`, keys: keysOf(supabaseUrl) }),
    cast: (vote) =>
      castRouteVote(database.connectionString, vote, (promise) => ctx.waitUntil(promise)),
  });
}

function answerSessionRefresh(request: Request, env: Env): Promise<Response> {
  const { SUPABASE_URL: supabaseUrl, SUPABASE_PUBLISHABLE_KEY: key, REFRESH_LIMIT: limit } = env;
  if (!supabaseUrl || !key || !limit) return Promise.resolve(codeAnswer(503, 'unavailable'));
  return handleSessionRefresh(request, {
    isAllowed: allowedBy(limit, 'refresh', request),
    refresh: (refreshToken) => refreshAtSupabase(supabaseUrl, key, refreshToken),
  });
}

async function handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;
  if (isRetiredDownloadPage(pathname)) return Response.redirect(new URL('/', url).toString(), 302);
  if (pathname.startsWith(SIGNBOARDS_PATH)) {
    return handleSignboard(request, env.ASSETS, env.SIGNBOARDS);
  }
  if (!pathname.startsWith('/api/')) return servePage(request, env.ASSETS);
  if (pathname === '/api/report') return answerReport(request, env, ctx);
  if (pathname === '/api/vote') return answerVote(request, env, ctx);
  if (pathname === '/api/session/refresh') return answerSessionRefresh(request, env);
  return codeAnswer(404, 'not_found');
}

// The Workers runtime requires a default export.
export default { fetch: handle };

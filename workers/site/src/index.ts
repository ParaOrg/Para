import { servePage } from './coming-soon';
import type { CountPoint } from './count-point';
import { countsTaken, handleCounts } from './counts';
import type { ErrorPoint } from './error-point';
import { errorsTaken, handleErrors } from './errors';
import { oldAddressResponse } from './old-address';
import { handleReport } from './report';
import { handleSignboard, SIGNBOARDS_PATH } from './signboards';
import type { BoardBucket } from './signboards';
import { submitRouteReport } from './submit';
import { isTurnstileVerified } from './turnstile';
import { countChannelOf, reportChannelOf } from '../../../src/shared/config/report-channel';
import type { ReportChannel } from '../../../src/shared/config/report-channel';
import { callerKey, isOverLimit, tooManyRequests } from '../../tiles/src/rate-limit';
import type { RateLimit } from '../../tiles/src/rate-limit';

/**
 * The site's Worker, `para`. wrangler.jsonc sends every address here first (run_worker_first):
 * /api/report is the route report, /api/errors the pages' error reports (errors.ts), /api/counts the
 * anonymous usage counts (counts.ts), /app/ redirects to the map, the old address's pages redirect to
 * para.ph (old-address.ts), /data/ has a limit for each address (workers/tiles/src/rate-limit.ts),
 * the signboards are read from R2 (signboards.ts), and any other address is the built file, with
 * Coming soon in the map's place on the production site (coming-soon.ts).
 */

/** The slice of Cloudflare's runtime this Worker uses, so it bundles with no install step. */
interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  REPORT_LIMIT: RateLimit;
  /** One address's requests a minute under /data/. Absent, there is no limit. */
  DATA_LIMIT?: RateLimit;
  /** The error reports' dataset and limits, one sender's and everyone's. Any absent, none is kept. */
  ERRORS?: { writeDataPoint: (point: ErrorPoint) => void };
  ERROR_LIMIT?: RateLimit;
  ERROR_ALL_LIMIT?: RateLimit;
  /** The usage counts' dataset and limits, in the same way. Any absent, none is kept. */
  COUNTS?: { writeDataPoint: (point: CountPoint) => void };
  COUNT_LIMIT?: RateLimit;
  COUNT_ALL_LIMIT?: RateLimit;
  /** 'yes' on staging and every Preview (wrangler.jsonc, `previews`). Absent on production. */
  IS_PREVIEW?: string;
  /** The published signboards' R2 bucket (wrangler.jsonc). Absent, boards come from dist/ alone. */
  SIGNBOARDS?: BoardBucket;
  /**
   * The reports' way to the database, as report_sender, encrypted and verified by Hyperdrive
   * (wrangler.jsonc, `hyperdrive`). Absent, as on a Preview, reports are unavailable.
   */
  REPORT_DB?: Hyperdrive;
  /** A secret the owner sets on the Worker; missing, reports are unavailable. */
  TURNSTILE_SECRET_KEY?: string;
}

/** A Hyperdrive binding (wrangler.jsonc, `hyperdrive`): the address the Worker connects to. */
interface Hyperdrive {
  connectionString: string;
}

/** The published map's files: the index, the lines, the signboards, the areas, the landmarks. */
const DATA_PATH = '/data/';

interface ExecutionContext {
  waitUntil: (promise: Promise<unknown>) => void;
}

const notFound = (): Response =>
  new Response(JSON.stringify({ code: 'not_found' }), {
    status: 404,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

/**
 * The download page that was at /app/ is gone; old links and the posters' QR codes land on the map.
 * A 302, not a 301: a browser keeps a 301 for good, and the address may hold a page again.
 */
const isRetiredDownloadPage = (pathname: string): boolean =>
  pathname === '/app' || pathname.startsWith('/app/');

const unavailable = (): Response =>
  new Response(JSON.stringify({ code: 'unavailable' }), {
    status: 503,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

/**
 * The sender, for a rate limit's key: handed to Cloudflare's limiter, in memory, and nowhere else,
 * never stored and never logged (Q196).
 */
const senderOf = (request: Request): string => request.headers.get('cf-connecting-ip') ?? 'unknown';

async function answerErrorReports(request: Request, env: Env): Promise<Response> {
  const { ERRORS: dataset, ERROR_LIMIT: senderLimit, ERROR_ALL_LIMIT: allLimit } = env;
  if (!dataset || !senderLimit || !allLimit) return errorsTaken();
  return handleErrors(request, {
    channelOf: reportChannelOf,
    isAllowed: async () => (await senderLimit.limit({ key: senderOf(request) })).success,
    isAllAllowed: async () => (await allLimit.limit({ key: 'all' })).success,
    write: (point) => dataset.writeDataPoint(point),
  });
}

/**
 * Each production version also has an address of its own, `<version>-para…workers.dev`, which looks
 * like a Preview's but writes to production's dataset. So a channel other than production's is kept
 * only where the Previews' own settings say it is one.
 */
function usageChannelOf(hostname: string, env: Env): ReportChannel | null {
  const channel = countChannelOf(hostname);
  return channel === 'production' || env.IS_PREVIEW === 'yes' ? channel : null;
}

async function answerUsageCounts(request: Request, env: Env): Promise<Response> {
  const { COUNTS: dataset, COUNT_LIMIT: senderLimit, COUNT_ALL_LIMIT: allLimit } = env;
  if (!dataset || !senderLimit || !allLimit) return countsTaken();
  return handleCounts(request, {
    channelOf: (hostname) => usageChannelOf(hostname, env),
    isAllowed: async () => (await senderLimit.limit({ key: callerKey(request) })).success,
    isAllAllowed: async () => (await allLimit.limit({ key: 'all' })).success,
    now: Date.now,
    write: (point) => dataset.writeDataPoint(point),
  });
}

async function handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;
  const oldAddress = oldAddressResponse(request, isRetiredDownloadPage(pathname));
  if (oldAddress) return oldAddress;
  if (isRetiredDownloadPage(pathname)) return Response.redirect(new URL('/', url).toString(), 302);
  if (pathname.startsWith(DATA_PATH) && (await isOverLimit(env.DATA_LIMIT, request))) {
    return tooManyRequests();
  }
  if (pathname.startsWith(SIGNBOARDS_PATH)) {
    return handleSignboard(request, env.ASSETS, env.SIGNBOARDS);
  }
  if (!pathname.startsWith('/api/')) return servePage(request, env.ASSETS);
  if (pathname === '/api/errors') return answerErrorReports(request, env);
  if (pathname === '/api/counts') return answerUsageCounts(request, env);
  if (pathname !== '/api/report') return notFound();
  const { REPORT_DB: database, TURNSTILE_SECRET_KEY: turnstileSecret } = env;
  if (!database || !turnstileSecret) return unavailable();
  return handleReport(request, {
    isAllowed: async () => (await env.REPORT_LIMIT.limit({ key: senderOf(request) })).success,
    isVerified: (token) => isTurnstileVerified(turnstileSecret, token),
    submit: (report) =>
      submitRouteReport(database.connectionString, report, (promise) => ctx.waitUntil(promise)),
  });
}

// The Workers runtime requires a default export.
export default { fetch: handle };

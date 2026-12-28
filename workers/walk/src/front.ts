// What para-walk answers. Walks come only through the site Worker's service binding (the `walk`
// method), never this Worker's own address, so no walk skips the site Worker's checks. Its address
// answers GET /health, which never wakes a container, and GET /check, the deploy's check walk, and
// only to a request that carries the check token: every call to a Durable Object renews its
// container's inactivity timeout, so an open address pinged every few minutes would keep a
// container awake, and billed, all day.
import { isWalkEnds } from './osrm';
import { pickName, POOL } from './pool';
import type { WalkAnswer, WalkerApi } from './types';

type WalkerOf = (name: string) => WalkerApi;

/** The request header that carries the check token (the Worker secret WALK_CHECK_TOKEN). */
export const CHECK_TOKEN_HEADER = 'x-walk-check';

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

/** A walk from one instance of the pool; ends that are not two near points get none. */
export function walkThroughPool(
  ends: unknown,
  walkerOf: WalkerOf,
  random: () => number = Math.random,
): Promise<WalkAnswer> {
  if (!isWalkEnds(ends)) return Promise.resolve({ walk: null, because: 'bad-ends' });
  return walkerOf(pickName(random)).walk({ from: ends.from, to: ends.to });
}

async function health(walkerOf: WalkerOf): Promise<Response> {
  const instances = await Promise.all(
    POOL.map(async (name) => ({ name, ...(await walkerOf(name).health()) })),
  );
  // Asleep is healthy; awake on an old image is not.
  const isOk = instances.every((instance) => instance.isCurrentImage);
  return json({ ok: isOk, instances }, isOk ? 200 : 503);
}

async function check(walkerOf: WalkerOf): Promise<Response> {
  const instances = [];
  for (const name of POOL) instances.push({ name, ...(await walkerOf(name).check()) });
  if (instances.some((instance) => !instance.isChecked)) {
    return json({ ok: false, instances }, 429);
  }
  const isOk = instances.every((instance) => 'metres' in instance && instance.metres !== null);
  return json({ ok: isOk, instances }, isOk ? 200 : 503);
}

const sha256 = async (text: string): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

/**
 * Whether the request carries the check token. Both are hashed first, so the comparison takes the
 * same time whatever the header holds. With no token set, nothing passes.
 */
async function hasCheckToken(request: Request, checkToken: string | undefined): Promise<boolean> {
  const sent = request.headers.get(CHECK_TOKEN_HEADER);
  if (!checkToken || sent === null) return false;
  const [sentHash, tokenHash] = await Promise.all([sha256(sent), sha256(checkToken)]);
  let difference = 0;
  for (let index = 0; index < tokenHash.length; index++) {
    difference |= (sentHash[index] ?? 0) ^ (tokenHash[index] ?? 0);
  }
  return difference === 0;
}

/**
 * para-walk's own address. Without the check token it answers 404 to everything, before any
 * Durable Object is asked, so a stranger's request never wakes a container or keeps one awake.
 */
export async function handleRequest(
  request: Request,
  walkerOf: WalkerOf,
  checkToken: string | undefined,
): Promise<Response> {
  if (!(await hasCheckToken(request, checkToken))) return json({ code: 'not_found' }, 404);
  const { pathname } = new URL(request.url);
  if (pathname !== '/health' && pathname !== '/check') return json({ code: 'not_found' }, 404);
  if (request.method !== 'GET') return json({ code: 'method_not_allowed' }, 405);
  try {
    return await (pathname === '/health' ? health(walkerOf) : check(walkerOf));
  } catch (error) {
    console.error('para-walk:', pathname, error);
    return json({ ok: false, code: 'unavailable' }, 503);
  }
}

// The instances that answer walks, and how long one stays awake (.scratch/walking-router/README.md,
// section 2). The durable_object scheduling policy has no max_instances, so this list is the cap
// on containers: one name before and at launch, a second (`walk-1`) at 100 times launch traffic.
// A unit test holds both settings for the phase we are in.
export const POOL = ['walk-0'] as const;

/**
 * A container sleeps after this long with no walk. Before launch, 10 minutes: well under the
 * watch's 15, so its /health never keeps a container awake. At launch, 6 hours (Cloudflare's most).
 */
export const SLEEP_AFTER_MS = 10 * 60 * 1000;

/** Durable Objects stay where they are first made; the first request may come from anywhere. */
export const LOCATION_HINT = 'apac';

/** One name of the pool, at random. */
export function pickName(random: () => number = Math.random): string {
  const index = Math.min(POOL.length - 1, Math.floor(random() * POOL.length));
  return POOL[index] ?? POOL[0];
}

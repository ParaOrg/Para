import { CURRENT_KEY } from './keys';
import { isBody } from './types';
import type { R2Bucket } from './types';

const CURRENT_TTL_MS = 5 * 60 * 1000;
const FILE_NAME = /^parapo-[0-9A-Za-z._-]+\.pmtiles$/;

export interface Current {
  file: string;
  builtAt: string;
  tiles: number;
}

function parseCurrent(value: unknown): Current {
  if (typeof value !== 'object' || value === null) throw new Error('current.json is not an object');
  const { file, builtAt, tiles }: Record<string, unknown> = Object.fromEntries(
    Object.entries(value),
  );
  if (typeof file !== 'string' || !FILE_NAME.test(file))
    throw new Error('current.json names no PMTiles file');
  if (typeof builtAt !== 'string') throw new Error('current.json has no builtAt');
  return { file, builtAt, tiles: typeof tiles === 'number' ? tiles : 0 };
}

/**
 * Reads a pointer file (`current.json`'s shape) at most once every five minutes per isolate.
 * `null` when the bucket has no such file, remembered for as long as a value would be, so a
 * missing optional pointer costs one read per five minutes, not one per request.
 * `keepWhenGone`: a pointer that disappears keeps its last value (production's must never go dark);
 * without it, a deleted pointer reads as `null` from the next read on.
 */
export function createPointerReader(
  bucket: R2Bucket,
  key: string,
  { now = Date.now, keepWhenGone = false }: { now?: () => number; keepWhenGone?: boolean } = {},
): () => Promise<Current | null> {
  let cached: { value: Current | null; readAt: number } | undefined;
  return async () => {
    if (cached && now() - cached.readAt < CURRENT_TTL_MS) return cached.value;
    try {
      const object = await bucket.get(key);
      if (!object || !isBody(object)) {
        // A pointer that was there names a file that still exists, so keep serving it.
        if (keepWhenGone && cached?.value) return cached.value;
        cached = { value: null, readAt: now() };
        return null;
      }
      const value = parseCurrent(JSON.parse(await new Response(object.body).text()));
      cached = { value, readAt: now() };
      return value;
    } catch (error) {
      if (cached?.value) return cached.value;
      throw error;
    }
  };
}

/** Reads `current.json` at most once every five minutes per isolate; throws until there is one. */
export function createCurrentReader(
  bucket: R2Bucket,
  now: () => number = Date.now,
): () => Promise<Current> {
  const read = createPointerReader(bucket, CURRENT_KEY, { now, keepWhenGone: true });
  return async () => {
    const value = await read();
    if (!value) throw new Error('no tiles published yet');
    return value;
  };
}

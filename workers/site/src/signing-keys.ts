import * as z from 'zod/mini';

/**
 * Supabase Auth's public signing keys (its JWKS), read from the project and kept in this isolate's
 * memory. Only public keys: they check a token's signature and can make none.
 */

const publicKeySchema = z.looseObject({
  kty: z.string(),
  kid: z.optional(z.string()),
  crv: z.optional(z.string()),
  x: z.optional(z.string()),
  y: z.optional(z.string()),
});
export type PublicKey = z.infer<typeof publicKeySchema>;

const keySetSchema = z.object({ keys: z.array(publicKeySchema) });

export interface SigningKeys {
  /** The key a token's header names, or null when the project has none by that id. */
  find: (kid: string) => Promise<PublicKey | null>;
}

/** Supabase's edge keeps the set 10 minutes; keeping it as long here adds at most that again. */
const KEEP_MS = 10 * 60_000;
/** A key not in the set is asked about again at most this often, however many tokens name one. */
const ASK_AGAIN_MS = 60_000;
const TIMEOUT_MS = 5_000;

/** The project's keys at `url` (`<project>/auth/v1/.well-known/jwks.json`). Throws when unreadable. */
export function signingKeys(
  url: string,
  fetcher: typeof fetch = fetch,
  now: () => number = Date.now,
): SigningKeys {
  let held: { keys: PublicKey[]; at: number } | null = null;

  const load = async (): Promise<PublicKey[]> => {
    const response = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`signing keys: HTTP ${response.status}`);
    const parsed = keySetSchema.safeParse(await response.json());
    if (!parsed.success) throw new Error('signing keys: not a key set');
    held = { keys: parsed.data.keys, at: now() };
    return parsed.data.keys;
  };

  return {
    async find(kid) {
      const keys = held && now() - held.at < KEEP_MS ? held.keys : await load();
      const found = keys.find((key) => key.kid === kid);
      if (found) return found;
      // A key the project began signing with since the set was read: ask once more, but not
      // for every token, or a made-up id would have the Worker ask Supabase on each request.
      if (held && now() - held.at >= ASK_AGAIN_MS) {
        return (await load()).find((key) => key.kid === kid) ?? null;
      }
      return null;
    },
  };
}

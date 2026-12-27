import { whatsNewSchema, type WhatsNew } from './whats-new-schema';

/** No hash in the name: it is read fresh, so a waiting version's notes are the ones served. */
export const WHATS_NEW_URL = '/whats-new.json';

/**
 * What changed in each release (public/whats-new.json). The host answers a missing file with the
 * map's page, so a reply that is not JSON is a failure, as any bad reply is.
 */
export async function fetchWhatsNew(): Promise<WhatsNew> {
  const response = await fetch(WHATS_NEW_URL, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`What's new answered ${response.status}`);
  if (!(response.headers.get('content-type') ?? '').startsWith('application/json')) {
    throw new Error("What's new did not answer with JSON");
  }
  return whatsNewSchema.parse(await response.json());
}

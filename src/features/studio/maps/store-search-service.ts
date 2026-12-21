import type { SpotMatch } from '@/features/routes/search/spot-source';
import type { LngLat } from '@/shared/utils/geo';

import { fetchStores, searchStores, type Stores } from './store-search-data';

/*
 * What the store search's worker (store-search-worker.ts) does with each message, kept apart from
 * the worker's own wiring so the unit checks run it in Node. The worker holds the 6.5 MB of store
 * names, read and folded once, so neither the read nor a keystroke's scan runs on the page's thread.
 */

/** What the page asks: read the files, or the stores a query matches. */
export type StoreRequest =
  { type: 'load' } | { type: 'search'; id: number; query: string; from: LngLat | null };

/** What the worker answers. */
export type StoreAnswer =
  | { type: 'loaded'; attribution: Stores['attribution'] }
  | { type: 'load-failed'; message: string }
  | { type: 'found'; id: number; matches: SpotMatch[] }
  | { type: 'search-failed'; id: number; message: string };

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * A handler holding one read of the stores: the first `load` reads them, a later one answers from
 * that read, and one after a failure reads again. A search waits for the read.
 */
export function storeSearchService(
  answer: (message: StoreAnswer) => void,
  load: () => Promise<Stores> = fetchStores,
): (request: StoreRequest) => Promise<void> {
  let stores: Promise<Stores> | null = null;
  const read = () => {
    stores ??= load().catch((error: unknown) => {
      stores = null;
      throw error;
    });
    return stores;
  };

  return async (request) => {
    if (request.type === 'load') {
      try {
        answer({ type: 'loaded', attribution: (await read()).attribution });
      } catch (error) {
        answer({ type: 'load-failed', message: messageOf(error) });
      }
      return;
    }
    try {
      const { stores: list } = await read();
      const matches = searchStores(request.query, list, request.from);
      answer({ type: 'found', id: request.id, matches });
    } catch (error) {
      answer({ type: 'search-failed', id: request.id, message: messageOf(error) });
    }
  };
}

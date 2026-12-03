import type { SpotMatch } from '@/features/routes/search/spot-source';
import type { LngLat } from '@/shared/utils/geo';
import { retryingImport } from '@/shared/utils/retrying-import';

import type { Stores } from './store-search-data';
import type { StoreAnswer, StoreRequest } from './store-search-service';

/** Where the stores come from, when not the files: a stand-in (stories). */
export type LoadStores = () => Promise<Stores>;

/** Reads the stores once and answers queries over them, off the page's thread or on it. */
export interface StoreSearcher {
  /** Reads the stores; the credit each source asks for once read. */
  load: () => Promise<Stores['attribution']>;
  /** The stores the query matches, best first (searchStores). */
  find: (query: string, from: LngLat | null) => Promise<SpotMatch[]>;
  /** Stops the worker, if any; a later load starts it again. */
  close: () => void;
}

/** What a search or read still out fails with once the searcher is closed: not a fault. */
export const STORE_SEARCH_CLOSED = new Error('The store search stopped.');

interface Pending<T> {
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

/** The searcher the studio uses: a worker that reads the files and scans them (store-search-worker.ts). */
export function workerSearcher(): StoreSearcher {
  let worker: Worker | null = null;
  let nextId = 0;
  // The worker answers each load in the order asked, and each search by its id.
  let loads: Pending<Stores['attribution']>[] = [];
  let searches = new Map<number, Pending<SpotMatch[]>>();

  const close = (error = STORE_SEARCH_CLOSED) => {
    worker?.terminate();
    worker = null;
    for (const pending of [...loads, ...searches.values()]) pending.reject(error);
    loads = [];
    searches = new Map();
  };

  const receive = (answer: StoreAnswer) => {
    if (answer.type === 'loaded') loads.shift()?.resolve(answer.attribution);
    else if (answer.type === 'load-failed') loads.shift()?.reject(new Error(answer.message));
    else {
      const pending = searches.get(answer.id);
      searches.delete(answer.id);
      if (answer.type === 'found') pending?.resolve(answer.matches);
      else pending?.reject(new Error(answer.message));
    }
  };

  const send = (request: StoreRequest) => {
    if (!worker) {
      worker = new Worker(new URL('./store-search-worker.ts', import.meta.url), {
        type: 'module',
        name: 'store-search',
      });
      worker.addEventListener('message', (event: MessageEvent<StoreAnswer>) => receive(event.data));
      // The worker's file did not load or threw: everything asked fails, and the next ask starts anew.
      worker.addEventListener('error', (event) =>
        close(new Error(event.message || 'The store search worker failed.')),
      );
      // An answer that could not be copied over would leave its search out for good.
      worker.addEventListener('messageerror', () =>
        close(new Error('An answer from the store search could not be read.')),
      );
    }
    worker.postMessage(request);
  };

  return {
    load: () =>
      new Promise((resolve, reject) => {
        loads.push({ resolve, reject });
        send({ type: 'load' });
      }),
    find: (query, from) =>
      new Promise((resolve, reject) => {
        const id = ++nextId;
        searches.set(id, { resolve, reject });
        send({ type: 'search', id, query, from });
      }),
    close: () => close(),
  };
}

/** The reader and the matcher, one chunk, for a searcher on the page's own thread. */
const loadModule = retryingImport(() => import('./store-search-data'));

/** A searcher on the page's thread over stand-in stores (stories): no worker, no files. */
export function inThreadSearcher(load: LoadStores): StoreSearcher {
  let stores: Stores | null = null;
  return {
    // Nothing to stop: the stand-in lives on the page.
    close: () => undefined,
    load: async () => {
      [stores] = await Promise.all([load(), loadModule()]);
      return stores.attribution;
    },
    find: async (query, from) => {
      const module = await loadModule();
      return stores ? module.searchStores(query, stores.stores, from) : [];
    },
  };
}

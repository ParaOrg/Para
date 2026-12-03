import { storeSearchService, type StoreRequest } from './store-search-service';

/*
 * The store search's worker: the studio starts it (store-searcher.ts) and asks it to read the
 * store files and to search them, so the page's thread never parses or scans them. Typed with the
 * page's own library (tsconfig has DOM, not WebWorker, and the two clash): a worker's
 * `postMessage(message)` and `message` event have the same shape as a window's.
 */

const handle = storeSearchService((message) => self.postMessage(message));

self.addEventListener('message', (event: MessageEvent<StoreRequest>) => {
  void handle(event.data);
});

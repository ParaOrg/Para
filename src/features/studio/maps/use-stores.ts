import { useEffect, useMemo, useState } from 'react';

import type { Spot, SpotSource } from '@/features/routes/search/spot-source';

import { ANSWERS_KEPT, answerFor, askKey, storeAsker, type StoreAnswerFor } from './store-asker';
import { sourceOf, type StoreSource } from './store-files';
import type { Stores } from './store-search-data';
import {
  STORE_SEARCH_CLOSED,
  inThreadSearcher,
  workerSearcher,
  type LoadStores,
} from './store-searcher';

export type { LoadStores } from './store-searcher';

type StoresState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; attribution: Stores['attribution'] }
  | { status: 'failed' };

/** The stores as place search reads them, and what the credit under the results needs. */
export interface StoreSearch {
  source: Omit<SpotSource, 'credit' | 'onPick'>;
  /** The credit each source asks for, once read. */
  attribution: Stores['attribution'] | null;
  /** Which sources the listed spots come from, for the credit. */
  sourcesOf: (listed: readonly Spot[]) => StoreSource[];
}

/**
 * The studio search's stores and establishments: nothing until asked (the field's focus or the
 * first letter), then both files read and searched in a worker (store-search-worker.ts), so
 * neither freezes the page; a failure stays one until "Try again". Given `load` (stories), the
 * stand-in is searched on the page's thread instead.
 *
 * Place search asks for a query's stores during its render (SpotSource.search is synchronous), so
 * the search answers from the answers it holds (answerFor: the query's own, a related one, or null
 * while it is coming) and asks the worker for the query, once; the answer comes back as state, a
 * new search function, and place search's memo runs again.
 */
export function useStores(load?: LoadStores): StoreSearch {
  const [state, setState] = useState<StoresState>({ status: 'idle' });
  const [answers, setAnswers] = useState<readonly StoreAnswerFor[]>([]);
  const [searcher] = useState(() => (load ? inThreadSearcher(load) : workerSearcher()));
  const [ask] = useState(() =>
    storeAsker(
      searcher.find,
      (answer) => setAnswers((held) => [...held, answer].slice(-ANSWERS_KEPT)),
      (error: unknown) => {
        // Closed with the search (unmounted): nothing went wrong.
        if (error === STORE_SEARCH_CLOSED) return;
        console.warn('Studio search could not search the stores.', error);
        setState({ status: 'failed' });
      },
    ),
  );

  // The worker holds some 50 MB once read: stopped with the search.
  useEffect(() => () => searcher.close(), [searcher]);

  const start = () => {
    setState({ status: 'loading' });
    searcher.load().then(
      (attribution) => setState({ status: 'ready', attribution }),
      (error: unknown) => {
        if (error === STORE_SEARCH_CLOSED) return;
        console.warn('Studio search could not read the stores.', error);
        setState({ status: 'failed' });
      },
    );
  };

  // A new function once the stores are read and with each answer, and only then: the rows' memo
  // keys on it.
  const isReady = state.status === 'ready';
  const search = useMemo<SpotSource['search']>(
    () =>
      isReady
        ? (query, from) => {
            const key = askKey(query, from);
            if (!answers.some((answer) => answer.key === key)) ask({ key, query, from });
            return answerFor(answers, query, from);
          }
        : () => [],
    [isReady, answers, ask],
  );

  return {
    source: {
      status: state.status,
      ask: () => {
        if (state.status === 'idle') start();
      },
      retry: () => {
        if (state.status === 'failed') start();
      },
      search,
      name: 'stores',
    },
    attribution: state.status === 'ready' ? state.attribution : null,
    sourcesOf: (listed) => (isReady ? [...new Set(listed.map(sourceOf))] : []),
  };
}

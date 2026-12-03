import type { SpotMatch } from '@/features/routes/search/spot-source';
import type { LngLat } from '@/shared/utils/geo';

/** A query as place search asks it: what is typed and where from, and the two as one key. */
export interface StoreAsk {
  key: string;
  query: string;
  from: LngLat | null;
}

/** The stores a query matched, by its key. */
export interface StoreAnswerFor {
  key: string;
  matches: SpotMatch[];
}

/** The key a query and where it was asked from make: the same two, the same answer. */
export const askKey = (query: string, from: LngLat | null): string =>
  `${query}\u0000${from ? from.join(',') : ''}`;

/**
 * Asks the searcher one query at a time. A query asked while another is out waits, and only the
 * latest one waits: keys typed faster than the worker answers skip to the newest, so the answers
 * never queue behind the typing. Asking the query already out is a no-op, so asking from a render
 * that runs twice asks once.
 */
export function storeAsker(
  find: (query: string, from: LngLat | null) => Promise<SpotMatch[]>,
  onAnswer: (answer: StoreAnswerFor) => void,
  onFail: (error: unknown) => void,
): (ask: StoreAsk) => void {
  let outKey: string | null = null;
  let waiting: StoreAsk | null = null;

  const send = (ask: StoreAsk) => {
    outKey = ask.key;
    find(ask.query, ask.from)
      .then((matches) => onAnswer({ key: ask.key, matches }), onFail)
      .finally(() => {
        outKey = null;
        const next = waiting;
        waiting = null;
        if (next && next.key !== ask.key) send(next);
      });
  };

  return (ask) => {
    if (ask.key === outKey) return;
    if (outKey === null) send(ask);
    else waiting = ask;
  };
}

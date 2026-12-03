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
  query: string;
  matches: SpotMatch[];
}

/** How many answers are kept: enough to backspace through a name without asking again. */
export const ANSWERS_KEPT = 16;

/**
 * What to list for a query from the answers held, newest last, while place search's other rows
 * lag a moment behind the typing too. In order: its own answer; the same words asked from
 * elsewhere (older distances); the newest answer to a query it extends, empty or not (typing on
 * past a name with no stores keeps none); the newest non-empty answer to a query that extends it
 * (backspacing); else null, still coming. Never another query's stores: "jollibee"'s are not
 * listed under "m".
 */
export function answerFor(
  answers: readonly StoreAnswerFor[],
  query: string,
  from: LngLat | null,
): SpotMatch[] | null {
  const key = askKey(query, from);
  let sameWords: SpotMatch[] | null = null;
  let typedOn: SpotMatch[] | null = null;
  let backspaced: SpotMatch[] | null = null;
  for (const answer of answers) {
    if (answer.key === key) return answer.matches;
    if (answer.query === query) sameWords = answer.matches;
    else if (query.startsWith(answer.query)) typedOn = answer.matches;
    else if (answer.query.startsWith(query) && answer.matches.length > 0) {
      backspaced = answer.matches;
    }
  }
  return sameWords ?? typedOn ?? backspaced;
}

/** The key a query and where it was asked from make: the same two, the same answer. */
export const askKey = (query: string, from: LngLat | null): string =>
  `${query}\u0000${from ? from.join(',') : ''}`;

/**
 * Asks the searcher one query at a time. A query asked while another is out waits, and only the
 * latest one waits: keys typed faster than the worker answers skip to the newest, so the answers
 * never queue behind the typing. Asking the query already out, or the one waiting, changes
 * nothing: place search asks from its render (useStores), which React may run twice or throw
 * away, so asking must stay idempotent.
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
      .then((matches) => onAnswer({ key: ask.key, query: ask.query, matches }), onFail)
      .finally(() => {
        outKey = null;
        const next = waiting;
        waiting = null;
        if (next && next.key !== ask.key) send(next);
      });
  };

  return (ask) => {
    if (ask.key === outKey || ask.key === waiting?.key) return;
    if (outKey === null) send(ask);
    else waiting = ask;
  };
}

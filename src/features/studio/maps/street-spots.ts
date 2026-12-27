import type { SpotSource } from '@/features/routes/search/spot-source';

type SpotSearch = SpotSource['search'];
type SpotStatus = SpotSource['status'];

/**
 * The streets' search and the stores' as one: every answer in hand, or null while one is still
 * coming and the others found nothing, so the query is not called empty before it is.
 */
export function searchWithStreets(stores: SpotSearch, streets: SpotSearch): SpotSearch {
  return (query, from) => {
    const answers = [streets(query, from), stores(query, from)];
    const answered = answers.filter((answer) => answer !== null);
    const isWaiting = answered.length < answers.length && answered.every((a) => a.length === 0);
    return isWaiting ? null : answered.flat();
  };
}

/**
 * The line under the results for the two: a failure first, then a read still going, each naming
 * which of them it is ("The streets didn’t load.", "Looking through stores and streets…").
 */
export function spotsStatus(
  stores: SpotStatus,
  streets: SpotStatus,
): Pick<SpotSource, 'status' | 'name'> {
  for (const status of ['failed', 'loading'] as const) {
    const names = [stores === status ? 'stores' : null, streets === status ? 'streets' : null];
    const named = names.filter((name) => name !== null);
    if (named.length > 0) return { status, name: named.join(' and ') };
  }
  return { status: stores === 'ready' || streets === 'ready' ? 'ready' : 'idle', name: 'stores' };
}

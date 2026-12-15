import { pastedProblem } from './search-look-up';

export interface StudioSearchFacts {
  query: string;
  /** Nothing found for what is typed, and nothing still on its way. */
  isEmpty: boolean;
  /** The landmarks failed while results are listed. */
  hasLandmarksFailed: boolean;
  /** The last change to the recent searches, or ''. */
  notice: string;
}

/**
 * What a screen reader hears as it changes: nothing found, why a pasted link goes nowhere, the
 * landmarks failing, or a recent search taken away. The field keeps focus, so nothing else would
 * tell it.
 */
export function studioSearchAnnouncement({
  query,
  isEmpty,
  hasLandmarksFailed,
  notice,
}: StudioSearchFacts): string {
  return [
    isEmpty ? `No results for “${query.trim()}”` : '',
    pastedProblem(query),
    hasLandmarksFailed ? 'Landmarks didn’t load; Try again is below.' : '',
    notice,
  ]
    .filter(Boolean)
    .join('. ');
}

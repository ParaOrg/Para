import { pastedProblem } from './pasted-problem';
import { scopeNoun, type SearchScope } from './search-groups';

export interface StudioSearchFacts {
  query: string;
  scope: SearchScope;
  /** Nothing found for what is typed, and nothing still on its way. */
  isEmpty: boolean;
  /** The rows listed for what is typed; 0 with nothing typed. */
  resultCount: number;
  /** The landmarks failed while results are listed. */
  hasLandmarksFailed: boolean;
  /** The last change to the recent searches, or ''. */
  notice: string;
}

/**
 * What a screen reader hears as it changes: how many results are listed, or nothing found, why a pasted link goes nowhere, the
 * landmarks failing, or a recent search taken away. The field keeps focus, so nothing else would
 * tell it.
 */
export function studioSearchAnnouncement({
  query,
  scope,
  isEmpty,
  resultCount,
  hasLandmarksFailed,
  notice,
}: StudioSearchFacts): string {
  return [
    isEmpty ? `No ${scopeNoun(scope)} for “${query.trim()}”` : '',
    resultCount > 0 ? `${resultCount} ${resultCount === 1 ? 'result' : 'results'}` : '',
    pastedProblem(query),
    hasLandmarksFailed ? 'Landmarks didn’t load; Try again is below.' : '',
    notice,
  ]
    .filter(Boolean)
    .join('. ');
}

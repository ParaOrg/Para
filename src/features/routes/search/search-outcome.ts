interface SearchOutcomeFacts {
  /** What the results answer: the text typed. */
  typed: string;
  /** Every route and row found, in any group. */
  foundCount: number;
  isStillLooking: boolean;
  hasFailed: boolean;
}

/** What stands under the results: a way to try again, rows to come, that nothing matched, or nothing. */
export type SearchOutcome = 'failed' | 'loading' | 'no-match' | 'answered';

/**
 * What the search has to say beside its results (commuter search, ticket 07). A failure comes
 * before what is still on its way, so a slow source never hides that another needs trying again;
 * and nothing matched only once every source has answered: before, it would be a guess.
 */
export function searchOutcome(facts: SearchOutcomeFacts): SearchOutcome {
  if (facts.hasFailed) return 'failed';
  if (facts.isStillLooking) return 'loading';
  return facts.typed.trim() !== '' && facts.foundCount === 0 ? 'no-match' : 'answered';
}

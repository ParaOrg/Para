import type { ConsentFacts } from '../consent/consent-facts';
import { STANDING_WORDS } from '../consent/withdrawal-words';

/** Where the account stands with its consent, in one line. */
export function standingLine(facts: ConsentFacts): string {
  switch (facts.state) {
    case 'agreed':
      return STANDING_WORDS.agreed(facts.at);
    case 'withdrawn':
      return STANDING_WORDS.withdrawn(facts.at);
    default:
      return STANDING_WORDS[facts.state];
  }
}

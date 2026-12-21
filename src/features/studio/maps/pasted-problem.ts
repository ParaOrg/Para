import { parsePastedLocation, type PastedLocation } from './pasted-location';

/** Why a pasted text moves the camera nowhere, in words the editor can act on. */
const NOT_A_SPOT = {
  'short-link':
    'Short links can’t be read here. Open it, then paste the full link or the coordinates.',
  'no-point': 'This link has no spot in it. Paste the coordinates instead.',
  outside: 'That spot is outside the Philippines. Check the coordinates.',
} satisfies Record<Exclude<PastedLocation['status'], 'found'>, string>;

/** Why the pasted text goes nowhere, or '' when it is no pasted link or point, or one that goes. */
export function pastedProblem(query: string): string {
  const pasted = parsePastedLocation(query.trim());
  return pasted && pasted.status !== 'found' ? NOT_A_SPOT[pasted.status] : '';
}

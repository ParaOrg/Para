import { parsePastedLocation, type PastedLocation } from './pasted-location';
import { ExternalLinkIcon } from './search-icons';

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

/** Google's own search page for a text: a link out, so nothing Google finds comes into Para. */
const googleMapsSearchUrl = (text: string): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;

interface SearchLookUpProps {
  /** What is typed in the studio's search. */
  query: string;
}

/**
 * Near the foot of the search's list: why a pasted link or point goes nowhere, else a link to
 * look the text up in Google Maps, in a new tab (the proposal's LookUpInGoogleMaps, 5114:2854).
 * The editor reads Google's page and pastes coordinates or a link back; only the camera moves.
 */
export function SearchLookUp({ query }: SearchLookUpProps) {
  const text = query.trim();
  const problem = pastedProblem(text);
  if (problem) return <p className="px-4 py-3 text-sm/5 text-text-secondary">{problem}</p>;
  if (parsePastedLocation(text) !== null || text.length < 2) return null;
  return (
    <a
      href={googleMapsSearchUrl(text)}
      target="_blank"
      rel="noopener noreferrer"
      className="flex w-fit items-center gap-1.5 px-4 py-2.5 text-sm/5 font-semibold text-text-primary underline outline-none focus-visible:ring-2 focus-visible:ring-brand-surface focus-visible:ring-inset"
    >
      Look up in Google Maps
      <span aria-hidden className="block size-4 text-text-secondary *:size-full">
        <ExternalLinkIcon />
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

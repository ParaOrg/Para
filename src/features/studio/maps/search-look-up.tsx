import { ExternalLinkIcon } from '@/features/routes/cards/external-link-icon';

import { parsePastedLocation } from './pasted-location';
import { pastedProblem } from './pasted-problem';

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
      className="flex w-fit items-center gap-1.5 px-4 py-2.5 text-sm/5 font-semibold text-text-primary underline outline-none focus-visible:ring-2 focus-visible:ring-para-border-focus focus-visible:ring-inset"
    >
      Look up in Google Maps
      <span aria-hidden className="block size-4 text-text-secondary *:size-full">
        <ExternalLinkIcon />
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

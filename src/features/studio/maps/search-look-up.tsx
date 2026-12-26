import { googleMapsSearchUrl } from './google-maps-search';
import { StudioIcon } from '../common/studio-icon';

interface SearchLookUpProps {
  /** What is typed in the studio's search. */
  query: string;
}

/**
 * Under the results: the way to look what is typed up in Google Maps, for a place none of them is.
 * SearchNothingFound has it as its button.
 */
export function SearchLookUp({ query }: SearchLookUpProps) {
  return (
    <a
      href={googleMapsSearchUrl(query.trim())}
      target="_blank"
      rel="noopener noreferrer"
      className="mx-2 mb-1 flex w-fit items-center gap-1.5 rounded-sm text-sm/5 font-medium text-para-text-action outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus"
    >
      Look up in Google Maps
      <span aria-hidden className="block size-4 *:size-full">
        <StudioIcon sign="elsewhere" />
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

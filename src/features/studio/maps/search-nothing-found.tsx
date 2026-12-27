import { ButtonLink } from '@/design-system/primitives/button-link';
import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';

import { googleMapsSearchUrl } from './google-maps-search';
import type { SearchScope } from './search-groups';
import { StudioIcon } from '../common/studio-icon';

interface SearchNothingFoundProps {
  /** What is typed in the studio's search. */
  query: string;
  scope: SearchScope;
}

/**
 * Nothing found (Figma 65:1274): what to try, then a way to look it up in Google Maps, in a new
 * tab, and paste what is found there. Nothing Google finds comes into Para. Under a chip another
 * kind may hold it, so that is the thing to try.
 */
export function SearchNothingFound({ query, scope }: SearchNothingFoundProps) {
  const text = query.trim();
  const isAll = scope === 'all';
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col items-center gap-4 px-6 py-8 text-center">
        <span
          aria-hidden
          className="grid size-12 place-items-center rounded-2xl bg-para-surface-sunken text-para-icon-secondary"
        >
          <span className="block size-6 *:size-full">
            <MagnifierIcon />
          </span>
        </span>
        <div className="flex max-w-full flex-col gap-1">
          <p className="text-base/6 font-bold wrap-anywhere text-para-text-primary">
            No results for “{text}”
          </p>
          <p className="text-sm/5 text-para-text-secondary">
            {isAll
              ? 'Check the spelling. Try a street, a barangay or a city.'
              : 'Try another kind, or All.'}
          </p>
        </div>
      </div>
      {isAll && text.length >= 2 && (
        <>
          <ButtonLink
            variant="secondary"
            label="Look up in Google Maps"
            firstIcon={<StudioIcon sign="elsewhere" />}
            aria-label="Look up in Google Maps (opens in a new tab)"
            href={googleMapsSearchUrl(text)}
            target="_blank"
            rel="noopener noreferrer"
          />
          <p className="p-2 text-sm/5 text-para-text-secondary">
            Found it there? Copy its link or coordinates and paste them here.
          </p>
        </>
      )}
    </div>
  );
}

import { BeforeTyping } from '@/features/routes/search/before-typing';
import { LocationOffPill } from '@/features/routes/search/location-off-pill';
import type { BeforeTypingState } from '@/features/routes/search/use-before-typing';

import { TypedResults } from './typed-results';
import type { usePagePlaceSearch } from './use-page-place-search';
import type { SearchField } from './use-search-field';

interface SearchBodyProps {
  search: SearchField;
  placeSearch: ReturnType<typeof usePagePlaceSearch>;
  /** With nothing typed: the chips and Recents (useBeforeTyping). */
  typing: BeforeTypingState;
  /** "Location is off" stands over them (useLocationOffPill). */
  isPillShown: boolean;
  onTurnOnLocation: () => void;
  /** The typed results are up: something typed, and not put away. */
  isListUp: boolean;
}

/** What the field shows under it: the chips and Recents with nothing typed, then the results. */
export function SearchBody({
  search,
  placeSearch,
  typing,
  isPillShown,
  onTurnOnLocation,
  isListUp,
}: SearchBodyProps) {
  if (!typing.isShown) {
    return (
      <TypedResults search={search} placeSearch={placeSearch} isListUp={isListUp} chips={typing} />
    );
  }
  return (
    <>
      {isPillShown && (
        <LocationOffPill
          onTurnOn={onTurnOnLocation}
          onFocusField={() => search.fieldRef.current?.focus()}
        />
      )}
      <BeforeTyping typing={typing} />
    </>
  );
}

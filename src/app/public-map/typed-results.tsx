import { CommuterResults } from '@/features/routes/search/commuter-results';
import { NoMatch } from '@/features/routes/search/no-match';
import { RoutesNearHere } from '@/features/routes/search/routes-near-here';
import type { ChipKind } from '@/features/routes/search/search-chips';
import type { BeforeTypingState } from '@/features/routes/search/use-before-typing';

import type { usePagePlaceSearch } from './use-page-place-search';
import type { SearchField } from './use-search-field';

interface TypedResultsProps {
  search: SearchField;
  /** Place search and its groups (usePagePlaceSearch). */
  placeSearch: Pick<ReturnType<typeof usePagePlaceSearch>, 'found' | 'results' | 'area'>;
  /** The results are up: something typed, and not put away. */
  isListUp: boolean;
  /** The chips under "No place called…", as with nothing typed (useBeforeTyping). */
  chips: Pick<BeforeTypingState, 'canListNear' | 'toggleChip'>;
}

/**
 * What the field shows once something is typed: the results in their groups, or that nothing
 * matched; and, after a landmark is picked and the field emptied, the routes near it.
 */
export function TypedResults({
  search,
  placeSearch: { found, results, area },
  isListUp,
  chips,
}: TypedResultsProps) {
  const { landmark } = found;
  if (search.query.trim() === '') {
    if (!landmark) return null;
    return (
      <div className="px-4 pb-4">
        <RoutesNearHere
          landmark={landmark}
          near={found.near}
          directionsAt={found.directionsAt}
          onPick={found.handlePickHintuan}
          onGoHere={found.handleGoHere}
          onClose={found.closeLandmark}
        />
      </div>
    );
  }
  if (!isListUp) return null;
  const focusField = () => search.fieldRef.current?.focus();
  if (results.unmatched) {
    // The text let go, the chip's places show where they do with nothing typed: on a wide map while
    // the field has focus, on a phone in its raised sheet, which a drag may have lowered.
    const handleChip = (kind: ChipKind) => {
      if (search.isFloating) focusField();
      search.raiseAgain();
      found.handleQueryChange('');
      chips.toggleChip(kind);
    };
    return (
      <NoMatch
        typed={results.unmatched}
        canListNear={chips.canListNear}
        onChip={handleChip}
        onFocusField={focusField}
      />
    );
  }
  return (
    <CommuterResults
      results={results}
      typed={search.query}
      areas={area.areas.list}
      hasKeyHints={search.isFloating}
      onRetry={found.retryFailed}
      // A phone's keyboard makes room for the list as a finger moves it.
      onTouchMove={search.isFloating ? undefined : () => search.fieldRef.current?.blur()}
      onFocusField={focusField}
    />
  );
}

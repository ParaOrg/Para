import type { Direction } from '@/features/routes/model/routes';
import { CommuterResults } from '@/features/routes/search/commuter-results';
import { RoutesNearHere } from '@/features/routes/search/routes-near-here';
import { SearchSourceNotes } from '@/features/routes/search/search-source-notes';
import type { SpotSource } from '@/features/routes/search/spot-source';

import type { usePagePlaceSearch } from './use-page-place-search';
import type { SearchField } from './use-search-field';

interface TypedResultsProps {
  search: SearchField;
  /** Place search and its groups (usePagePlaceSearch). */
  placeSearch: Pick<ReturnType<typeof usePagePlaceSearch>, 'found' | 'results' | 'area'>;
  /** The streets as this query finds them (SpotSource's `statusFor`). */
  streets: SpotSource;
  /** The results are up: something typed, and not put away. */
  isListUp: boolean;
  directionsAt: (hotspotId: string) => readonly Direction[];
}

/**
 * What the field shows once something is typed: the results in their groups, or that nothing
 * matched; and, after a landmark is picked and the field emptied, the routes near it.
 */
export function TypedResults({
  search,
  placeSearch: { found, results, area },
  streets,
  isListUp,
  directionsAt,
}: TypedResultsProps) {
  const { landmark } = found;
  if (search.query.trim() === '') {
    if (!landmark) return null;
    return (
      <div className="px-4 pb-4">
        <RoutesNearHere
          landmark={landmark}
          near={found.near}
          directionsAt={directionsAt}
          onPick={found.handlePickHintuan}
          onGoHere={found.handleGoHere}
          onClose={found.closeLandmark}
        />
      </div>
    );
  }
  if (!isListUp) return null;
  if (results.emptyMessage) {
    return (
      <>
        <SourceNotes found={found} area={area} streets={streets} />
        <p className="px-4 pt-3 pb-7 text-base-lower text-text-secondary">{results.emptyMessage}</p>
      </>
    );
  }
  return (
    <CommuterResults
      results={results}
      typed={search.query}
      areas={area.areas.list}
      hasKeyHints={search.isFloating}
      notes={<SourceNotes found={found} area={area} streets={streets} />}
      // A phone's keyboard makes room for the list as a finger moves it.
      onTouchMove={search.isFloating ? undefined : () => search.fieldRef.current?.blur()}
      onFocusField={() => search.fieldRef.current?.focus()}
    />
  );
}

/** What is still coming, or failed; the credits are the groups' own (CommuterOsmCredit). */
function SourceNotes({
  found,
  area,
  streets,
}: Pick<TypedResultsProps, 'streets'> & Pick<TypedResultsProps['placeSearch'], 'found' | 'area'>) {
  return (
    <SearchSourceNotes
      rows={[]}
      landmarks={found.landmarks.state}
      areas={area.areas}
      spots={streets}
      onRetry={found.landmarks.retry}
    />
  );
}

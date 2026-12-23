import { LocationIcon } from '@/design-system/primitives/location-icon';

import { CommuterResults } from './commuter-results';
import { NoMatchWords } from './no-match-words';
import { RecentRow } from './recent-row';
import { resultId } from './result-id';
import { SearchResultRow } from './search-result-row';
import { FINDING_YOU } from './start-location';
import type { StartSearchState } from './use-start-search';

interface StartSearchListProps {
  search: StartSearchState;
  /** Puts the caret back in the field: where focus goes when the button it was on leaves. */
  onFocusField: () => void;
  /** A finger moving the results: a phone's keyboard is put away. */
  onTouchMove: () => void;
}

/**
 * Under the field that looks for a start (Figma frame 9b, 5391:3620): their own location and
 * Recents before typing, then the search's own results.
 */
export function StartSearchList({ search, onFocusField, onTouchMove }: StartSearchListProps) {
  const { location, recents, firstRecent, startsId, activeStart } = search;
  const { results, query, isTyped } = search;
  if (results.unmatched && isTyped) {
    return (
      <NoMatchWords
        typed={results.unmatched}
        tip="Check the spelling, or try a nearby landmark or a hintuan."
      />
    );
  }
  if (isTyped) {
    return (
      <CommuterResults
        results={results}
        typed={query}
        areas={search.areas}
        hasKeyHints={false}
        onRetry={search.retry}
        onTouchMove={onTouchMove}
        onFocusField={onFocusField}
      />
    );
  }
  if (!location && recents.length === 0) return null;
  const headingId = `${startsId}-heading`;
  return (
    <div id={startsId} role="listbox" aria-label="Suggestions">
      {location && (
        <SearchResultRow
          id={resultId(startsId, 0)}
          facts={{
            icon: 'place',
            label: location.isFinding ? FINDING_YOU : 'Use my location',
            detail: '',
            line: null,
            note: null,
          }}
          typed=""
          glyph={<LocationIcon />}
          isActive={activeStart === 0}
          isDisabled={location.isFinding}
          onPick={location.onTurnOn}
        />
      )}
      {recents.length > 0 && (
        <div role="group" aria-labelledby={headingId}>
          <p id={headingId} className="px-4 pt-3 pb-1 text-xs/4 font-semibold text-text-secondary">
            Recents
          </p>
          {recents.map(({ recent, row }, index) => (
            <RecentRow
              key={recent.key}
              id={resultId(startsId, firstRecent + index)}
              recent={recent}
              isActive={firstRecent + index === activeStart}
              onPick={() => search.pick(row)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

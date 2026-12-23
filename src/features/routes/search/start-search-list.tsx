import { CommuterResults } from './commuter-results';
import { NoMatchWords } from './no-match-words';
import { RecentRow } from './recent-row';
import { resultId } from './result-id';
import type { StartSearchState } from './use-start-search';

interface StartSearchListProps {
  search: StartSearchState;
  /** Puts the caret back in the field: where focus goes when the button it was on leaves. */
  onFocusField: () => void;
  /** A finger moving the results: a phone's keyboard is put away. */
  onTouchMove: () => void;
}

/**
 * Under the field that looks for a start (Figma frame 9b, 5391:3620): Recents before typing, then
 * the search's own results.
 */
export function StartSearchList({ search, onFocusField, onTouchMove }: StartSearchListProps) {
  const { recents, recentsId, activeRecent, results, query, isTyped } = search;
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
  if (recents.length === 0) return null;
  const headingId = `${recentsId}-heading`;
  return (
    <>
      <p id={headingId} className="px-4 pt-3 pb-1 text-xs/4 font-semibold text-text-secondary">
        Recents
      </p>
      <div id={recentsId} role="listbox" aria-labelledby={headingId}>
        {recents.map(({ recent, row }, index) => (
          <RecentRow
            key={recent.key}
            id={resultId(recentsId, index)}
            recent={recent}
            isActive={index === activeRecent}
            onPick={() => search.pick(row)}
          />
        ))}
      </div>
    </>
  );
}

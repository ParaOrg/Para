import type { ReactNode } from 'react';

import type { SpotSource } from '@/features/routes/search/spot-source';
import type { AreaSource } from '@/features/routes/search/use-areas';

import { parsePastedLocation } from './pasted-location';
import { pastedProblem } from './pasted-problem';
import { listedRows } from './search-groups';
import { SearchKeyRow } from './search-key-row';
import { SearchLookUp } from './search-look-up';
import { SearchNothingFound } from './search-nothing-found';
import { SearchNotice } from './search-notice';
import { SearchPasteTip } from './search-paste-tip';
import { SearchScopeChips } from './search-scope-chips';
import { SearchSkeleton } from './search-skeleton';
import { StudioSearchNotes } from './studio-search-notes';
import { StudioSearchRecents } from './studio-search-recents';
import { StudioSearchResults } from './studio-search-results';
import type { useStudioPlaceSearch } from './use-studio-place-search';

interface StudioSearchPanelProps {
  search: ReturnType<typeof useStudioPlaceSearch>;
  areas: AreaSource;
  spots: SpotSource;
  /** What is found to take down or put back, under the results (SubjectStatusList). */
  subjects: ReactNode;
  /** A result or a recent search pressed: the caller folds the search away with the pick. */
  onPicked: () => void;
  /** A button that goes as it is pressed: the caret goes back in the field first. */
  onReturnFocus: () => void;
}

/**
 * What stands under the studio search's field while it is open (Figma page C): the places looked
 * up last before anything is typed; then the chips, the results in their groups or what to try
 * when there are none, where the sources stand and their credits, and what can be taken down; and
 * on a computer the keys. Pasted coordinates list their one row, with no chips. The rows scroll
 * between the chips and the keys, which stay put.
 */
export function StudioSearchPanel({
  search,
  areas,
  spots,
  subjects,
  onPicked,
  onReturnFocus,
}: StudioSearchPanelProps) {
  const { listId, query, scope, isTyping, groups, recents, activeIndex } = search;
  const text = query.trim();
  const problem = isTyping ? pastedProblem(text) : '';
  const isPasted = isTyping && parsePastedLocation(text) !== null;
  const rows = isTyping ? listedRows(groups) : [];
  const hasRecents = !isTyping && recents.length > 0;

  return (
    <>
      {isTyping && !isPasted && (
        <SearchScopeChips scope={scope} onScopeChange={search.handleScopeChange} />
      )}
      <div className="flex min-h-0 flex-col gap-1 overflow-y-auto overscroll-contain @max-bar-wide/bar:flex-1">
        {hasRecents && (
          <StudioSearchRecents
            id={listId}
            recents={recents}
            activeIndex={activeIndex}
            onPick={(recent) => {
              search.pickRecent(recent);
              onPicked();
            }}
            onForget={(recent) => {
              onReturnFocus();
              search.forget(recent);
            }}
            onClear={() => {
              onReturnFocus();
              search.clearRecents();
            }}
          />
        )}
        {!isTyping && <SearchPasteTip />}
        {rows.length > 0 && (
          <StudioSearchResults
            id={listId}
            groups={groups}
            typed={query}
            isOneKind={scope !== 'all'}
            activeIndex={activeIndex}
            onPick={(row) => {
              search.pickRow(row);
              onPicked();
            }}
            onViewAll={(kind) => kind !== 'go-to' && search.handleScopeChange(kind)}
          />
        )}
        {problem && <SearchNotice text={problem} />}
        {search.isLooking && <SearchSkeleton />}
        {search.isEmpty && <SearchNothingFound query={query} scope={scope} />}
        {isTyping && !isPasted && (
          <StudioSearchNotes
            rows={rows}
            landmarks={search.landmarks.state}
            areas={areas}
            spots={spots}
            onRetryLandmarks={search.landmarks.retry}
          />
        )}
        {rows.length > 0 && !isPasted && text.length >= 2 && <SearchLookUp query={query} />}
        {isTyping && !isPasted && subjects}
      </div>
      {((isTyping && !problem) || hasRecents) && (
        <div className="hidden @bar-wide/bar:block">
          <SearchKeyRow />
        </div>
      )}
    </>
  );
}

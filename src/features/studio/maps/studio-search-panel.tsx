import { SearchKeyHints } from '@/features/routes/search/search-key-hints';
import type { SearchRow } from '@/features/routes/search/search-rows';
import { SearchSourceNotes } from '@/features/routes/search/search-source-notes';
import type { SpotSource } from '@/features/routes/search/spot-source';
import type { AreaSource } from '@/features/routes/search/use-areas';
import type { LandmarksState } from '@/features/routes/search/use-landmarks';

import { parsePastedLocation } from './pasted-location';
import type { RecentSearch } from './recent-searches';
import {
  listedRows,
  scopeNoun,
  type SearchGroup,
  type SearchGroupKind,
  type SearchScope,
} from './search-groups';
import { SearchLookUp } from './search-look-up';
import { SearchScopeChips } from './search-scope-chips';
import { StudioSearchRecents } from './studio-search-recents';
import { StudioSearchResults } from './studio-search-results';

interface StudioSearchPanelProps {
  listId: string;
  query: string;
  scope: SearchScope;
  /** Something is typed: the results in their groups; else the recent searches. */
  isTyping: boolean;
  groups: readonly SearchGroup[];
  recents: readonly RecentSearch[];
  activeIndex: number;
  /** Nothing found, and nothing still on its way. */
  isEmpty: boolean;
  landmarks: LandmarksState;
  areas: AreaSource;
  spots: SpotSource;
  onRetryLandmarks: () => void;
  onScopeChange: (scope: SearchScope) => void;
  onViewAll: (kind: SearchGroupKind) => void;
  onPickRow: (row: SearchRow) => void;
  onPickRecent: (recent: RecentSearch) => void;
  onForgetRecent: (recent: RecentSearch) => void;
  onClearRecents: () => void;
}

/**
 * The list under the studio search's field (Studio search proposal, states 2, 3, 4, 8 and 9):
 * the scope chips, then the editor's recent searches before anything is typed, or the results in
 * their groups, or "No results"; where the sources stand and their credits; a link to look the
 * text up in Google Maps; and the keys. Pasted coordinates list their one row, with no chips. On a
 * phone (the Studio bar's own width, `bar`) it fills the screen under the bar, with no corners,
 * shadow or keys (Figma 5301:3863); its rows scroll under the chips.
 */
export function StudioSearchPanel(props: StudioSearchPanelProps) {
  const { listId, query, isTyping, groups, isEmpty } = props;
  const isPasted = isTyping && parsePastedLocation(query.trim()) !== null;
  const rows = listedRows(groups);

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col bg-bg-surface pt-1 @bar-wide/bar:flex-none @bar-wide/bar:rounded-xl @bar-wide/bar:shadow-large">
      {!isPasted && <SearchScopeChips scope={props.scope} onScopeChange={props.onScopeChange} />}
      {/* The list scrolls within the window; the chips and the keys stay put. */}
      <div className="min-h-0 flex-1 overflow-y-auto @bar-wide/bar:max-h-[calc(100dvh-14rem)] @bar-wide/bar:flex-none">
        {!isTyping && props.recents.length > 0 && (
          <StudioSearchRecents
            id={listId}
            recents={props.recents}
            activeIndex={props.activeIndex}
            onPick={props.onPickRecent}
            onForget={props.onForgetRecent}
            onClear={props.onClearRecents}
          />
        )}
        {!isTyping && (
          <p className="px-4 py-2 text-xs/4 text-text-secondary">
            Paste coordinates, or a Google Maps or OpenStreetMap link, to go to a spot.
          </p>
        )}
        {isTyping && rows.length > 0 && (
          <StudioSearchResults
            id={listId}
            groups={groups}
            typed={query}
            activeIndex={props.activeIndex}
            onPick={props.onPickRow}
            onViewAll={props.onViewAll}
          />
        )}
        {isEmpty && (
          <div className="flex flex-col gap-1.5 px-4 pt-3 pb-2 text-sm/5">
            <p className="text-text-primary">
              No {scopeNoun(props.scope)} for{' '}
              <strong className="font-bold">“{query.trim()}”</strong>
            </p>
            {/* Under a chip, other kinds may hold it: the spelling is not the thing to check. */}
            {props.scope === 'all' && (
              <ul className="flex flex-col gap-1.5 text-text-secondary">
                <li>• Check the spelling.</li>
                <li>• Try a street, a barangay or a city.</li>
                <li>• Paste coordinates, or a Google Maps or OpenStreetMap link.</li>
              </ul>
            )}
          </div>
        )}
        {isTyping && (
          <SearchSourceNotes
            rows={rows}
            landmarks={props.landmarks}
            areas={props.areas}
            spots={props.spots}
            onRetry={props.onRetryLandmarks}
          />
        )}
        {isTyping && <SearchLookUp query={query} />}
      </div>
      <div className="hidden @bar-wide/bar:block">
        <SearchKeyHints canForget={!isTyping && props.recents.length > 0} />
      </div>
    </div>
  );
}

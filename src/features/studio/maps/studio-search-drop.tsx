import type { SpotSource } from '@/features/routes/search/spot-source';
import type { AreaSource } from '@/features/routes/search/use-areas';

import { StudioSearchPanel } from './studio-search-panel';
import { SubjectStatusList } from './subject-status-list';
import type { useStudioPlaceSearch } from './use-studio-place-search';

interface StudioSearchDropProps {
  search: ReturnType<typeof useStudioPlaceSearch>;
  areas: AreaSource;
  spots: SpotSource;
  /** Clear all took the recent searches away: the caret goes back in the field. */
  onRecentsCleared: () => void;
  /** Given signed in on the workshop: the routes and places to take down are listed. */
  onSubjectChanged?: () => void;
}

/**
 * What hangs from the Studio bar's search while its list is open: the list, and signed in on the
 * workshop the routes and places to take down. On a computer it is the list's own 384 wide, 8
 * under the bar from the field's left edge, as the account menu hangs (Figma 5300:3319); on a
 * phone it fills the screen under the bar (5301:3863), less its 52 and the status bar.
 */
export function StudioSearchDrop({
  search,
  areas,
  spots,
  onRecentsCleared,
  onSubjectChanged,
}: StudioSearchDropProps) {
  return (
    <div className="absolute inset-x-0 top-full z-10 flex h-[calc(100dvh-3.25rem-env(safe-area-inset-top))] flex-col bg-bg-surface @bar-wide/bar:right-auto @bar-wide/bar:mt-2 @bar-wide/bar:h-auto @bar-wide/bar:w-96 @bar-wide/bar:gap-2 @bar-wide/bar:bg-transparent">
      <StudioSearchPanel
        listId={search.listId}
        query={search.query}
        scope={search.scope}
        isTyping={search.isTyping}
        groups={search.groups}
        recents={search.recents}
        activeIndex={search.activeIndex}
        isEmpty={search.isEmpty}
        areas={areas}
        spots={spots}
        landmarks={search.landmarks.state}
        onRetryLandmarks={search.landmarks.retry}
        onScopeChange={search.handleScopeChange}
        onViewAll={(kind) => kind !== 'go-to' && search.handleScopeChange(kind)}
        onPickRow={search.pickRow}
        onPickRecent={search.pickRecent}
        onForgetRecent={search.forget}
        onClearRecents={() => {
          search.clearRecents();
          onRecentsCleared();
        }}
      />
      {search.isTyping && onSubjectChanged && (
        <div className="w-full shrink-0">
          <SubjectStatusList query={search.query} onChanged={onSubjectChanged} />
        </div>
      )}
    </div>
  );
}

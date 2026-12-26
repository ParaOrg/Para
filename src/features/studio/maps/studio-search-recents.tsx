import { CrossIcon } from '@/features/routes/search/cross-icon';
import { SearchResultRow } from '@/features/routes/search/search-result-row';

import type { RecentSearch } from './recent-searches';
import { optionId } from './studio-search-results';

interface StudioSearchRecentsProps {
  /** The listbox's id, as StudioSearchResults' is. */
  id: string;
  recents: readonly RecentSearch[];
  activeIndex: number;
  onPick: (recent: RecentSearch) => void;
  onForget: (recent: RecentSearch) => void;
  onClear: () => void;
}

/**
 * The editor's recent searches, before anything is typed (Studio search proposal, state 2):
 * "Recent" with Clear all, then each search as its row showed it, with a ✕ that takes it off the
 * list. Clear all stands outside the list, a button the keyboard reaches; a row's ✕ is the
 * pointer's, as the keyboard takes the row the arrows are on off with Delete, and the list says so.
 * The ✕ lies over its row as the row's sibling, not inside the option, which holds no control.
 */
export function StudioSearchRecents({
  id,
  recents,
  activeIndex,
  onPick,
  onForget,
  onClear,
}: StudioSearchRecentsProps) {
  const headingId = `${id}-heading`;
  const hintId = `${id}-hint`;
  return (
    <>
      <div className="flex items-center justify-between px-4 pt-3 pb-1 text-xs/4 font-semibold">
        <span id={headingId} className="text-text-secondary">
          Recent
        </span>
        <button
          type="button"
          onClick={onClear}
          className="rounded-sm text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-para-border-focus"
        >
          Clear all<span className="sr-only"> recent searches</span>
        </button>
      </div>
      <p id={hintId} className="sr-only">
        Press Delete to remove a recent search.
      </p>
      <div id={id} role="listbox" aria-labelledby={headingId} aria-describedby={hintId}>
        {recents.map((recent, index) => (
          <div key={recent.key} role="none" className="relative">
            <SearchResultRow
              id={optionId(id, index)}
              facts={{ ...recent, note: null }}
              typed=""
              isActive={index === activeIndex}
              onPick={() => onPick(recent)}
              hasEndButton
            />
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              title="Remove from recent"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onForget(recent)}
              className="absolute top-1/2 right-3 block size-6 -translate-y-1/2 rounded-lg p-1 text-text-primary *:size-full hover:bg-bg-fill-secondary"
            >
              <CrossIcon />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

import { CrossIcon } from './cross-icon';
import { resultId } from './place-search-results';
import type { RecentPick } from './recent-picks';
import { HistoryIcon } from './search-icons';
import { SearchResultRow } from './search-result-row';
import type { SearchRow } from './search-rows';
import type { ListedPick } from './use-recent-picks';

interface RecentPicksListProps {
  /** The listbox's id: the field's aria-controls names it. */
  id: string;
  listed: readonly ListedPick[];
  activeIndex: number;
  onPick: (row: SearchRow) => void;
  onForget: (recent: RecentPick) => void;
  /** `hadFocus`: Clear was pressed from the keyboard, its focus to go back to the field. */
  onClear: (hadFocus: boolean) => void;
}

/**
 * Recents (frame 2): "Recents" with Clear on its right, then the last picks, newest first, each
 * the history glyph, its name and kind, and ✕ that takes it off the list. Nothing at all with none.
 * Clear stands outside the list, a button the keyboard reaches. A row's ✕ lies over its row as the
 * row's sibling: it is for the pointer and for a screen reader (a phone's has no Delete key), and
 * the keyboard uses Delete on the row the arrows are on, which the list says.
 */
export function RecentPicksList({
  id,
  listed,
  activeIndex,
  onPick,
  onForget,
  onClear,
}: RecentPicksListProps) {
  if (listed.length === 0) return null;
  const headingId = `${id}-heading`;
  const hintId = `${id}-hint`;
  return (
    <>
      <div className="flex items-center justify-between px-4 pt-3 pb-1 text-xs/4 font-semibold">
        <span id={headingId} className="text-text-secondary">
          Recents
        </span>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => onClear(event.currentTarget === document.activeElement)}
          className="rounded-sm text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-surface"
        >
          Clear<span className="sr-only"> recent searches</span>
        </button>
      </div>
      <p id={hintId} className="sr-only">
        Press Delete to remove a recent search.
      </p>
      <div id={id} role="listbox" aria-labelledby={headingId} aria-describedby={hintId}>
        {listed.map(({ recent, row }, index) => (
          <div key={recent.key} role="none" className="relative">
            <SearchResultRow
              id={resultId(id, index)}
              facts={{
                icon: 'place',
                label: recent.name,
                detail: recent.detail,
                line: null,
                note: null,
              }}
              typed=""
              isActive={index === activeIndex}
              onPick={() => onPick(row)}
              hasEndButton
              glyph={<HistoryIcon />}
            />
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Remove from recent: ${recent.name}`}
              title="Remove from recent"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onForget(recent)}
              className="absolute top-1/2 right-3 block size-6 -translate-y-1/2 rounded-full p-1 text-text-primary *:size-full hover:bg-bg-fill-secondary"
            >
              <CrossIcon />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

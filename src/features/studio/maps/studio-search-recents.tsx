import { CrossButton } from './cross-button';
import { optionId } from './option-id';
import type { RecentSearch } from './recent-searches';
import { SearchListHeading } from './search-list-heading';
import { SearchRow } from './search-row';

interface StudioSearchRecentsProps {
  /** The listbox's id, as StudioSearchResults' is. */
  id: string;
  recents: readonly RecentSearch[];
  activeIndex: number;
  onPick: (recent: RecentSearch) => void;
  /** One taken off the list, or all of them: the caller keeps the caret in the field. */
  onForget: (recent: RecentSearch) => void;
  onClear: () => void;
}

/**
 * The places an editor looked up last, before anything is typed (Figma 65:6): "Recent" with Clear
 * all, then each as its row showed it, with a ✕ of its own. The rows are a listbox, which holds
 * nothing but its options, so the ✕s are a list beside it, on the same grid: one stands at the end
 * of its row however tall the name makes it. The keyboard also takes the row the arrows are on off
 * with Delete, and the listbox says so.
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
      <SearchListHeading id={headingId} title="Recent">
        <button
          type="button"
          onClick={onClear}
          className="rounded-sm outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus"
        >
          Clear all<span className="sr-only"> recent searches</span>
        </button>
      </SearchListHeading>
      <p id={hintId} className="sr-only">
        Press Delete to remove a recent search.
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1">
        <div
          id={id}
          role="listbox"
          aria-labelledby={headingId}
          aria-describedby={hintId}
          className="contents *:col-start-1"
        >
          {recents.map((recent, index) => (
            <SearchRow
              key={recent.key}
              id={optionId(id, index)}
              facts={{ ...recent, note: null }}
              typed=""
              isActive={index === activeIndex}
              onPick={() => onPick(recent)}
              gridRow={index + 1}
            />
          ))}
        </div>
        <ul aria-label="Remove a recent search" className="contents *:col-start-2">
          {recents.map((recent, index) => (
            <li key={recent.key} style={{ gridRow: index + 1 }} className="flex">
              <CrossButton
                label={`Remove ${recent.label} from recent`}
                // The caret stays in the field, and the list open with it.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onForget(recent)}
              />
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

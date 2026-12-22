import type { MouseEvent } from 'react';

import type { CommuterResult } from './commuter-groups';
import { CrossIcon } from './cross-icon';
import type { ListedPick, RecentPick } from './recent-picks';
import { resultId } from './result-id';
import { HistoryIcon } from './search-icons';
import { SearchResultRow } from './search-result-row';

interface RecentPicksListProps {
  /** The listbox's id: the field's aria-controls names it. */
  id: string;
  listed: readonly ListedPick[];
  activeIndex: number;
  onPick: (row: CommuterResult) => void;
  onForget: (recent: RecentPick) => void;
  onClear: () => void;
  /** Puts the caret back in the field: where focus goes when the button it was on leaves. */
  onFocusField: () => void;
}

/** Whether the button pressed had focus: a keyboard's or a screen reader's press, not a pointer's. */
const hadFocus = (event: MouseEvent<HTMLButtonElement>) =>
  event.currentTarget === document.activeElement;

/**
 * Recents (frame 2): "Recents" with Clear on its right, then the last picks, newest first, each
 * the history glyph, its name and kind, and ✕ that takes it off the list. Nothing at all with none.
 *
 * The rows are a listbox of options alone, as the field's arrows need (aria-activedescendant), and
 * Delete takes off the row they are on. The ✕s are a list of their own after it, each a button in
 * the tab order, for a screen reader (a phone's has no Delete key) and the pointer: the two share
 * one grid's rows (subgrid), so each ✕ sits on its row whatever the rows' height; the list takes
 * no taps but the ✕s', so a tap beside one still picks its row. A button pressed
 * from the keyboard hands its focus on as it leaves: to the next ✕, else the one before, else the
 * field, never to the page.
 */
export function RecentPicksList(props: RecentPicksListProps) {
  const { id, listed, activeIndex, onPick, onForget, onClear, onFocusField } = props;
  if (listed.length === 0) return null;
  const headingId = `${id}-heading`;
  const hintId = `${id}-hint`;
  const removeId = (index: number) => `${id}-remove-${index}`;

  const handleForget = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    if (hadFocus(event)) {
      const next = index + 1 < listed.length ? index + 1 : index - 1;
      if (next >= 0) document.getElementById(removeId(next))?.focus();
      else onFocusField();
    }
    onForget(listed[index].recent);
  };
  const handleClear = (event: MouseEvent<HTMLButtonElement>) => {
    if (hadFocus(event)) onFocusField();
    onClear();
  };

  return (
    <>
      <div className="flex items-center justify-between px-4 pt-3 pb-1 text-xs/4 font-semibold">
        <span id={headingId} className="text-text-secondary">
          Recents
        </span>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={handleClear}
          className="rounded-sm text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-surface"
        >
          Clear<span className="sr-only"> recent searches</span>
        </button>
      </div>
      <p id={hintId} className="sr-only">
        Press Delete to remove a recent search.
      </p>
      {/* A row each, by count: known only as the list is drawn. */}
      <div className="grid" style={{ gridTemplateRows: `repeat(${listed.length}, auto)` }}>
        <div
          id={id}
          role="listbox"
          aria-labelledby={headingId}
          aria-describedby={hintId}
          className="col-start-1 row-span-full grid grid-rows-subgrid"
        >
          {listed.map(({ recent, row }, index) => (
            <SearchResultRow
              key={recent.key}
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
          ))}
        </div>
        <ul
          aria-label="Remove a recent search"
          className="pointer-events-none col-start-1 row-span-full grid grid-rows-subgrid justify-self-end pr-3"
        >
          {listed.map(({ recent }, index) => (
            <li key={recent.key} className="flex items-center">
              <button
                id={removeId(index)}
                type="button"
                aria-label={`Remove from recent: ${recent.name}`}
                title="Remove from recent"
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => handleForget(event, index)}
                className="pointer-events-auto block size-6 rounded-full p-1 text-text-primary outline-none *:size-full hover:bg-bg-fill-secondary focus-visible:ring-2 focus-visible:ring-brand-surface"
              >
                <CrossIcon />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

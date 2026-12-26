import { useId } from 'react';

import { rowKey, type SearchRow as Row } from '@/features/routes/search/search-rows';

import { optionId } from './option-id';
import { GROUP_TITLE, type SearchGroup, type SearchGroupKind } from './search-groups';
import { SearchListHeading } from './search-list-heading';
import { SearchRow } from './search-row';
import { isPastedSpot, searchRowFacts } from './search-row-facts';

interface StudioSearchResultsProps {
  /** The listbox's id: the field's aria-controls names it, and each option's id starts with it. */
  id: string;
  groups: readonly SearchGroup[];
  /** What is typed: bold in each name. */
  typed: string;
  /** A chip is on: one kind is listed, and the chip says which, so it has no heading. */
  isOneKind: boolean;
  /** The row the arrows are on, counted through every group, or -1. */
  activeIndex: number;
  onPick: (row: Row) => void;
  /** "View all (N)": the group's chip. */
  onViewAll: (kind: SearchGroupKind) => void;
}

/**
 * The results in their groups (Figma 65:420): each group a labelled group of options under its
 * heading, "View all (N)" beside a heading whose group lists fewer than it found. View all is the
 * pointer's way to a group's chip; the keyboard has the chips themselves, so it is no option and
 * takes no focus.
 */
export function StudioSearchResults({
  id,
  groups,
  typed,
  isOneKind,
  activeIndex,
  onPick,
  onViewAll,
}: StudioSearchResultsProps) {
  const headingId = useId();
  // Where each group's rows start in the count through every group.
  const starts = groups.map((_, at) =>
    groups.slice(0, at).reduce((count, group) => count + group.rows.length, 0),
  );
  return (
    <div id={id} role="listbox" aria-label="Search results" className="flex flex-col gap-1">
      {groups.map(({ kind, rows, total }, groupAt) => {
        const title = GROUP_TITLE[kind];
        const hasHeading = title !== null && !isOneKind;
        const titleId = `${headingId}-${kind}`;
        return (
          <div
            key={kind}
            role="group"
            aria-labelledby={hasHeading ? titleId : undefined}
            aria-label={hasHeading ? undefined : (title ?? 'Go to')}
          >
            {hasHeading && (
              <SearchListHeading id={titleId} title={title}>
                {total > rows.length && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => onViewAll(kind)}
                    className="hover:underline"
                  >
                    View all ({total})
                  </button>
                )}
              </SearchListHeading>
            )}
            {rows.map((row, rowAt) => {
              const rowIndex = starts[groupAt] + rowAt;
              return (
                <SearchRow
                  key={rowKey(row)}
                  id={optionId(id, rowIndex)}
                  facts={searchRowFacts(row)}
                  typed={typed}
                  isActive={rowIndex === activeIndex}
                  isNext={isPastedSpot(row)}
                  onPick={() => onPick(row)}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

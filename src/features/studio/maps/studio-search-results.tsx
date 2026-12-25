import { useId } from 'react';

import { SearchResultRow } from '@/features/routes/search/search-result-row';
import { rowKey, type SearchRow } from '@/features/routes/search/search-rows';

import { GROUP_TITLE, type SearchGroup, type SearchGroupKind } from './search-groups';
import { searchRowFacts } from './search-row-facts';

interface StudioSearchResultsProps {
  /** The listbox's id: the field's aria-controls names it, and each option's id starts with it. */
  id: string;
  groups: readonly SearchGroup[];
  /** What is typed: bold in each name. */
  typed: string;
  /** The row the arrows are on, counted through every group, or -1. */
  activeIndex: number;
  onPick: (row: SearchRow) => void;
  /** "View all (N)": the group's chip. */
  onViewAll: (kind: SearchGroupKind) => void;
}

/** The id of the option at an index through every group, for aria-activedescendant. */
export const optionId = (listId: string, index: number): string => `${listId}-${index}`;

/**
 * The results in their groups (Studio search proposal, state 3): each group a labelled group of
 * options under its heading, "View all (N)" beside a heading whose group lists fewer than it
 * found. View all is the pointer's way to a group's chip; the keyboard has the chips themselves,
 * so it is no option and takes no focus.
 */
export function StudioSearchResults({
  id,
  groups,
  typed,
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
    <div id={id} role="listbox" aria-label="Search results">
      {groups.map((group, groupAt) => {
        const title = GROUP_TITLE[group.kind];
        const titleId = `${headingId}-${group.kind}`;
        return (
          <div
            key={group.kind}
            role="group"
            aria-labelledby={title ? titleId : undefined}
            aria-label={title ? undefined : 'Go to'}
          >
            {title && (
              <div
                role="presentation"
                className="flex items-center justify-between px-4 pt-3 pb-1 text-xs/4 font-semibold"
              >
                <span id={titleId} className="text-text-secondary">
                  {title}
                </span>
                {group.total > group.rows.length && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => onViewAll(group.kind)}
                    className="text-text-primary hover:underline"
                  >
                    View all ({group.total})
                  </button>
                )}
              </div>
            )}
            {group.rows.map((row, rowAt) => {
              const rowIndex = starts[groupAt] + rowAt;
              return (
                <SearchResultRow
                  key={rowKey(row)}
                  id={optionId(id, rowIndex)}
                  facts={searchRowFacts(row)}
                  typed={typed}
                  isActive={rowIndex === activeIndex}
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

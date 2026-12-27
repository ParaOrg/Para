import {
  COMMUTER_GROUP_TITLE,
  type CommuterGroup,
  type CommuterGroupKind,
} from './commuter-groups';

interface ViewAllButtonsProps {
  groups: readonly CommuterGroup[];
  /** The grid row each group's heading is on. */
  gridRows: readonly number[];
  /** A group to open alone, and whether its button had the focus, which it loses as it goes. */
  onViewAll: (kind: CommuterGroupKind, hadFocus: boolean) => void;
}

/**
 * "View all (N)" on the heading of each group that found more rows than it lists (Figma frame 3).
 * A listbox may hold no button, so they stand beside it in the page, in the tab order after it,
 * and share its grid's rows (subgrid), each on its heading; they take no taps but their own.
 */
export function ViewAllButtons({ groups, gridRows, onViewAll }: ViewAllButtonsProps) {
  return (
    <div className="pointer-events-none col-start-1 row-span-full grid grid-rows-subgrid justify-items-end justify-self-end pr-4">
      {groups.map(
        ({ kind, results, total }, at) =>
          total > results.length && (
            <button
              key={kind}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => onViewAll(kind, event.currentTarget === document.activeElement)}
              // Known only as the list is drawn.
              style={{ gridRow: gridRows[at] }}
              className="pointer-events-auto mt-3 mb-1 rounded-sm text-xs/4 font-semibold text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-surface"
            >
              View all ({total})
              <span className="sr-only"> {COMMUTER_GROUP_TITLE[kind].toLowerCase()}</span>
            </button>
          ),
      )}
    </div>
  );
}

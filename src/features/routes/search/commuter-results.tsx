import { useLayoutEffect, useRef } from 'react';

import {
  COMMUTER_GROUP_TITLE,
  listsOsmRow,
  type CommuterGroup,
  type CommuterGroupKind,
} from './commuter-groups';
import { CommuterOsmCredit } from './commuter-osm-credit';
import { CommuterResultGroup } from './commuter-result-group';
import { ResultsBackRow } from './results-back-row';
import { SearchFailedLine } from './search-failed-line';
import { SearchKeyHints } from './search-key-hints';
import { SkeletonRows } from './skeleton-rows';
import type { CommuterResultsState } from './use-commuter-results';
import { ViewAllButtons } from './view-all-buttons';
import type { Area } from '../published/area-file-schema';

interface CommuterResultsProps {
  /** The results in their groups (useCommuterResults). */
  results: CommuterResultsState;
  /** What is typed: bold in each name and in where it is. */
  typed: string;
  /** The area index, for where each result is; empty until it is read. */
  areas: readonly Area[];
  /** A wide map: the keys, at the panel's foot. */
  hasKeyHints: boolean;
  /** Asks for every file that failed again. */
  onRetry: () => void;
  /** A finger moving the list: a phone's keyboard is put away. */
  onTouchMove?: () => void;
  /** Puts the caret back in the field: where focus goes when the button it was on leaves. */
  onFocusField: () => void;
}

/** Each group's first grid row, and its first result's index, counted through the groups before. */
function placesOf(groups: readonly CommuterGroup[]) {
  let index = 0;
  return groups.map((group, at) => {
    const place = { startIndex: index, gridRow: index + at + 1 };
    index += group.results.length;
    return place;
  });
}

/**
 * The commuter's results as they type (Figma frames 3 and 12, 5385:2707): Routes, Hintuans &
 * stations, Places, then Areas & streets, up to three rows each, and "View all (N)" on the heading
 * of a group that found more, which opens it alone, "‹ Results" over it.
 *
 * One listbox, a group each; the "View all" buttons share its grid (ViewAllButtons).
 * OpenStreetMap's credit is under the rows while any is its. Under every group, whatever is in
 * already kept: skeletons while one of its files is on its way (frame 4b), or that one failed,
 * which a group alone says too when it lists from that file.
 */
export function CommuterResults({
  results,
  typed,
  areas,
  hasKeyHints,
  onRetry,
  onTouchMove,
  onFocusField,
}: CommuterResultsProps) {
  const { listId, groups, viewed, view, outcome } = results;
  const root = useRef<HTMLDivElement>(null);
  const lastViewed = useRef(viewed);
  // A group opened alone, or left, starts at its top, wherever the list was scrolled to.
  useLayoutEffect(() => {
    if (lastViewed.current === viewed) return;
    lastViewed.current = viewed;
    root.current?.scrollIntoView({ block: 'start' });
  }, [viewed]);

  const places = placesOf(groups);
  const isAlone = viewed !== null;
  const gridRows = groups.reduce((sum, group) => sum + group.results.length + (isAlone ? 0 : 1), 0);
  const handleViewAll = (kind: CommuterGroupKind, hadFocus: boolean) => {
    if (hadFocus) onFocusField();
    view(kind);
  };

  return (
    <div ref={root} onTouchMove={onTouchMove} className="flex min-h-full flex-col">
      {viewed && (
        <div className="pt-3 pb-1">
          <ResultsBackRow
            title={COMMUTER_GROUP_TITLE[viewed]}
            onBack={(isFromKeyboard) => {
              if (isFromKeyboard) onFocusField();
              view(null);
            }}
          />
        </div>
      )}
      {results.hasList && (
        // A row each, by count: known only as the list is drawn.
        <div
          className="grid grid-cols-1"
          style={{ gridTemplateRows: `repeat(${Math.max(gridRows, 1)}, auto)` }}
        >
          <div
            id={listId}
            role="listbox"
            aria-label="Search results"
            // Busy, it may stand empty: its rows are on their way.
            aria-busy={results.isBusy}
            className="col-start-1 row-span-full grid grid-cols-1 grid-rows-subgrid"
          >
            {groups.map((group, at) => (
              <CommuterResultGroup
                key={group.kind}
                listId={listId}
                group={group}
                startIndex={places[at].startIndex}
                activeIndex={results.activeIndex}
                isAlone={isAlone}
                typed={typed}
                areas={areas}
                onPick={results.pick}
              />
            ))}
          </div>
          {!isAlone && (
            <ViewAllButtons
              groups={groups}
              gridRows={places.map((place) => place.gridRow)}
              onViewAll={handleViewAll}
            />
          )}
        </div>
      )}
      {listsOsmRow(groups) && <CommuterOsmCredit />}
      {!isAlone && outcome === 'loading' && <SkeletonRows />}
      {outcome === 'failed' && <SearchFailedLine onRetry={onRetry} onFocusField={onFocusField} />}
      {hasKeyHints && (
        <div className="sticky bottom-0 mt-auto bg-bg-surface">
          <SearchKeyHints canForget={false} />
        </div>
      )}
    </div>
  );
}

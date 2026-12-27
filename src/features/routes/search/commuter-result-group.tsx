import { useId, type ReactNode } from 'react';

import {
  COMMUTER_GROUP_TITLE,
  resultKey,
  type CommuterGroup,
  type CommuterResult,
} from './commuter-groups';
import { commuterRowFacts } from './commuter-row-facts';
import { resultId } from './result-id';
import { SchoolIcon } from './search-icons';
import { SearchResultRow } from './search-result-row';
import { VehicleIcon } from '../cards/vehicle-icon';
import type { Area } from '../published/area-file-schema';

interface CommuterResultGroupProps {
  /** The listbox's id, which every row's starts with. */
  listId: string;
  group: CommuterGroup;
  /** Where its rows start, and the row the arrows are on (or -1), counted through every group. */
  startIndex: number;
  activeIndex: number;
  /** Drawn alone, its name is over the list already: no heading of its own. */
  isAlone: boolean;
  typed: string;
  areas: readonly Area[];
  onPick: (result: CommuterResult) => void;
}

/** Drawn in place of the kind's glyph: what a route rides, and a school's own. */
function glyphOf(result: CommuterResult): ReactNode {
  if (result.type === 'route')
    return result.match.vehicle && <VehicleIcon vehicle={result.match.vehicle} />;
  if (result.type !== 'landmark') return undefined;
  const { kind } = result.match.landmark;
  if (kind !== 'school' && kind !== 'university') return undefined;
  // In the places' grey, as the glyphs of the rows around it (SearchTypeIcon).
  return (
    <span className="block text-text-secondary *:size-full">
      <SchoolIcon />
    </span>
  );
}

/**
 * One group of the commuter's results: its heading, then its rows, a labelled group of the one
 * listbox. Its rows are the list's own grid's, so "View all" (CommuterResults) sits on its heading.
 */
export function CommuterResultGroup({
  listId,
  group,
  startIndex,
  activeIndex,
  isAlone,
  typed,
  areas,
  onPick,
}: CommuterResultGroupProps) {
  const titleId = useId();
  const title = COMMUTER_GROUP_TITLE[group.kind];
  const rowCount = group.results.length + (isAlone ? 0 : 1);
  return (
    <div
      role="group"
      aria-labelledby={isAlone ? undefined : titleId}
      aria-label={isAlone ? title : undefined}
      className="grid grid-cols-1 grid-rows-subgrid"
      // Its heading and its rows, by count: known only as the list is drawn.
      style={{ gridRow: `span ${rowCount}` }}
    >
      {!isAlone && (
        <span id={titleId} className="px-4 pt-3 pb-1 text-xs/4 font-semibold text-text-secondary">
          {title}
        </span>
      )}
      {group.results.map((result, at) => (
        <SearchResultRow
          key={resultKey(result)}
          id={resultId(listId, startIndex + at)}
          facts={commuterRowFacts(result, areas)}
          typed={typed}
          isDetailMatched
          isActive={startIndex + at === activeIndex}
          onPick={() => onPick(result)}
          glyph={glyphOf(result)}
        />
      ))}
    </div>
  );
}

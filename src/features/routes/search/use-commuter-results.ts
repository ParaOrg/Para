import { useDeferredValue, useId, useMemo, useState, type KeyboardEvent } from 'react';

import {
  COMMUTER_GROUP_TITLE,
  commuterGroups,
  resultKey,
  type CommuterGroupKind,
  type CommuterResult,
} from './commuter-groups';
import { resultId } from './result-id';
import { searchRoutes } from './route-search';
import { searchOutcome } from './search-outcome';
import type { SearchRow } from './search-rows';
import type { Hotspot } from '../model/hotspots';
import type { ModePicks } from '../model/mode-filter';
import type { Direction } from '../model/routes';

interface CommuterResultsInputs {
  query: string;
  /** Place search's rows for it (usePlaceSearch), uncut, and whether more may still come. */
  rows: readonly SearchRow[];
  isStillLooking: boolean;
  /** Whether a file a text needs did not load, for every group or the one viewed (usePlaceSearch). */
  hasFailedFor: (text: string, viewed: CommuterGroupKind | null) => boolean;
  /** The map's routes, the places they run between, and the kinds of ride its filter keeps. */
  directions: readonly Direction[];
  hotspots: readonly Hotspot[];
  modePicks: ModePicks;
  onPick: (result: CommuterResult) => void;
  /** Escape, once the list is closed. */
  onEscape: () => void;
}

/**
 * The commuter's results in their groups (commuter search, ticket 06): the routes beside place
 * search's rows, the group "View all" opened alone, and the row the arrows are on, which go
 * through every group's rows and skip the headings. The row on is kept by its key, so it stays on
 * its place as a file comes in, and is the row picked when "‹ Results" comes back to the list.
 * Any change to the text starts over.
 */
export function useCommuterResults(inputs: CommuterResultsInputs) {
  const { query, rows, directions, hotspots, modePicks } = inputs;
  const listId = useId();
  const [viewed, setViewed] = useState<CommuterGroupKind | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [seen, setSeen] = useState(query);
  if (seen !== query) {
    setSeen(query);
    setViewed(null);
    setActiveKey(null);
  }
  // A moment behind the typing, as place search's rows are (useSearchRows).
  const matchedQuery = useDeferredValue(query);
  const routes = useMemo(
    () => searchRoutes(matchedQuery, directions, hotspots, modePicks),
    [matchedQuery, directions, hotspots, modePicks],
  );
  const groups = useMemo(() => commuterGroups(routes, rows, viewed), [routes, rows, viewed]);
  const listed = groups.flatMap((group) => group.results);
  const activeIndex = listed.findIndex((result) => resultKey(result) === activeKey);
  // Of the text the rows answer, not of a letter just typed, which nothing has looked for yet.
  const outcome = searchOutcome({
    typed: matchedQuery,
    foundCount: routes.length + rows.length,
    isStillLooking: inputs.isStillLooking,
    hasFailed: inputs.hasFailedFor(matchedQuery, viewed),
  });

  const pick = (result: CommuterResult) => {
    setActiveKey(resultKey(result));
    inputs.onPick(result);
  };
  // The field keeps focus (aria-activedescendant), so the browser would not scroll the row in.
  const moveTo = (index: number) => {
    setActiveKey(resultKey(listed[index]));
    document.getElementById(resultId(listId, index))?.scrollIntoView({ block: 'nearest' });
  };
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const { key } = event;
    if (key === 'Escape') inputs.onEscape();
    else if (listed.length === 0) return;
    else if (key === 'ArrowDown') moveTo((activeIndex + 1) % listed.length);
    else if (key === 'ArrowUp') moveTo(activeIndex > 0 ? activeIndex - 1 : listed.length - 1);
    else if (key === 'Enter') pick(listed[Math.max(activeIndex, 0)]);
    else return;
    // The field's own key: taken here, so the card behind the field does not act on it too.
    event.preventDefault();
  };
  /** "View all (N)", and "‹" back to every group (null). */
  const view = (kind: CommuterGroupKind | null) => {
    setViewed(kind);
    setActiveKey(null);
  };

  return {
    listId,
    groups,
    viewed,
    activeIndex,
    /** The listbox is up: with rows, or busy, its rows on their way. */
    hasList: listed.length > 0 || inputs.isStillLooking,
    /** A source is still on its way: more rows may come. */
    isBusy: inputs.isStillLooking,
    outcome,
    /** A file failed, though a group viewed alone may list nothing from it. */
    hasFailed: inputs.hasFailedFor(matchedQuery, null),
    /** What was typed, trimmed, once nothing matched it; else empty. */
    unmatched: outcome === 'no-match' ? matchedQuery.trim() : '',
    /** How many were found, for a screen reader: each group's, not only the rows listed. */
    count: groups.reduce((sum, group) => sum + group.total, 0),
    /** The row the arrows are on, by its group: "Routes, 1 of 4"; empty with none on. */
    activePlace: activePlaceIn(groups, activeKey),
    view,
    pick,
    keyDown,
  };
}

/** Where the row on is, by its group: "Routes, 1 of 4". */
function activePlaceIn(
  groups: ReturnType<typeof commuterGroups>,
  activeKey: string | null,
): string {
  for (const { kind, results, total } of groups) {
    const at = results.findIndex((result) => resultKey(result) === activeKey);
    if (at >= 0) return `${COMMUTER_GROUP_TITLE[kind]}, ${at + 1} of ${total}`;
  }
  return '';
}

/** What the page's search reads of it (useCommuterResults). */
export type CommuterResultsState = ReturnType<typeof useCommuterResults>;

import { useId, useState, type KeyboardEvent } from 'react';

import type { CommuterResult } from './commuter-groups';
import { planEndOf } from './plan-end';
import { resultId } from './result-id';
import { rowStep } from './row-step';
import type { SearchRow } from './search-rows';
import { useCommuterResults } from './use-commuter-results';
import { usePlaceSearch, type PlaceSearchInputs } from './use-place-search';
import { useRecentPicks } from './use-recent-picks';
import { useSearchNotice } from './use-search-notice';
import type { PlanEnd } from '../model/nearest-para-places';
import type { Direction } from '../model/routes';

/** What the start's search looks through: the page's own search's sources, already read or on their way. */
export type StartSources = Pick<
  PlaceSearchInputs,
  'hotspots' | 'directions' | 'links' | 'areas' | 'spots'
> &
  Required<Pick<PlaceSearchInputs, 'landmarks'>>;

/** A route is no place to start from: none is looked for. */
const NO_ROUTES: readonly Direction[] = [];
const NO_MODES: [] = [];
const NOTHING = () => undefined;
/** Asked for only with location off. */
const NOWHERE = () => null;

/** One place: the same Para box, or the same point. */
const isSamePlace = (one: PlanEnd, other: PlanEnd) =>
  one.hotspotId === other.hotspotId && one.at[0] === other.at[0] && one.at[1] === other.at[1];

/**
 * The search for a place to start from (go-here ticket 10): the page's own search in a second
 * field, over the sources it has already read. The same groups and rows, less the routes; before
 * typing, Recents, less the routes and the place planned to (`there`). A pick is never remembered.
 */
export function useStartSearch(
  sources: StartSources,
  there: PlanEnd,
  onPick: (row: SearchRow) => void,
) {
  const [query, setQuery] = useState('');
  const recentsId = useId();
  const [activeRecent, setActiveRecent] = useState(-1);
  const { hotspots, directions } = sources;
  const recents = useRecentPicks(hotspots, directions).listed.flatMap(({ recent, row }) =>
    row.type === 'route' || isSamePlace(planEndOf(row), there) ? [] : [{ recent, row }],
  );
  const found = usePlaceSearch({
    ...sources,
    field: { query, onQueryChange: setQuery },
    whereNow: NOWHERE,
  });
  const pick = (result: CommuterResult) => {
    if (result.type !== 'route') onPick(result);
  };
  const results = useCommuterResults({
    query,
    rows: found.rows,
    isStillLooking: found.isStillLooking,
    hasFailedFor: found.hasFailedFor,
    directions: NO_ROUTES,
    hotspots,
    modePicks: NO_MODES,
    onPick: pick,
    onEscape: NOTHING,
  });
  const isTyped = query.trim() !== '';
  const notice = useSearchNotice({
    typing: { isShown: !isTyped, notice: '' },
    isLocationOffShown: false,
    isListUp: isTyped,
    results,
  });

  const recentsKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const next = rowStep(event.key, activeRecent, recents.length);
    if (next !== null) {
      setActiveRecent(next);
      document.getElementById(resultId(recentsId, next))?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && activeRecent >= 0) onPick(recents[activeRecent].row);
    else return;
    event.preventDefault();
  };
  const typedListId = results.hasList ? results.listId : undefined;
  const shownRecentsId = recents.length > 0 ? recentsId : undefined;
  const activeIndex = isTyped ? results.activeIndex : activeRecent;
  const listId = isTyped ? typedListId : shownRecentsId;

  return {
    query,
    isTyped,
    change: (text: string) => {
      setActiveRecent(-1);
      found.handleQueryChange(text);
    },
    /** The field's key, but Escape, which is the field's own. */
    keyDown: isTyped ? results.keyDown : recentsKeyDown,
    recents,
    activeRecent,
    recentsId,
    results,
    areas: sources.areas.list,
    retry: found.retryFailed,
    pick,
    /** The listbox on show, and the row the arrows are on: the field's combobox. */
    listId,
    activeId: listId && activeIndex >= 0 ? resultId(listId, activeIndex) : undefined,
    /** What a screen reader hears as the results change. */
    notice,
  };
}

/** What the start's field and list read of it (useStartSearch). */
export type StartSearchState = ReturnType<typeof useStartSearch>;

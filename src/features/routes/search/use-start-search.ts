import { useId, useMemo, useState, type KeyboardEvent } from 'react';

import type { CommuterResult } from './commuter-groups';
import { placeSpot } from './place-near';
import { resultId } from './result-id';
import { rowStep } from './row-step';
import { boxToOpen, type SearchRow } from './search-rows';
import { useCommuterResults } from './use-commuter-results';
import { usePlaceSearch, type PlaceSearchInputs } from './use-place-search';
import { useRecentPicks } from './use-recent-picks';
import { useSearchNotice } from './use-search-notice';
import type { Hotspot } from '../model/hotspots';
import type { PlanEnd } from '../model/nearest-para-places';
import { placeKey } from '../model/places';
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

/** Whether a row is the place planned to: the same Para place, by any of its boxes, or its very point. */
function isSamePlace(row: SearchRow, there: PlanEnd, hotspots: readonly Hotspot[]): boolean {
  const box = hotspots.find(({ id }) => id === there.hotspotId);
  if (row.type === 'place') return !!box && placeKey(boxToOpen(row.match)) === placeKey(box);
  const [lng, lat] = placeSpot(row).point;
  return !box && lng === there.at[0] && lat === there.at[1];
}

/**
 * The search for a place to start from (go-here ticket 10): the page's own search in a second
 * field, over the sources it has already read. The same groups and rows, and before typing
 * Recents, each less the routes and the place planned to (`there`), which no ride goes to from
 * itself. A pick is never remembered.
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
    row.type === 'route' || isSamePlace(row, there, hotspots) ? [] : [{ recent, row }],
  );
  const found = usePlaceSearch({
    ...sources,
    field: { query, onQueryChange: setQuery },
    whereNow: NOWHERE,
  });
  // Made anew only with the rows, as the groups are made from them.
  const rows = useMemo(
    () => found.rows.filter((row) => !isSamePlace(row, there, hotspots)),
    [found.rows, there, hotspots],
  );
  const pick = (result: CommuterResult) => {
    if (result.type !== 'route') onPick(result);
  };
  const results = useCommuterResults({
    query,
    rows,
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

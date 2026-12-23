import { useId, useState, type KeyboardEvent } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { resultKey, type CommuterResult } from './commuter-groups';
import { resultId } from './result-id';
import { rowOfChipPlace, type ChipKind } from './search-chips';
import { useChipPick } from './use-chip-pick';
import type { LandmarksState } from './use-landmarks';
import type { RecentPicks } from './use-recent-picks';
import type { Hotspot } from '../model/hotspots';

interface BeforeTypingInputs {
  query: string;
  /** Focus in the field or in what it shows, or a phone's sheet the field has raised. */
  isEngaged: boolean;
  /** Counts the field pressed or focused: each brings back what a pick or Escape put away. */
  wakes: number;
  /** Counts the ways back from a picked place's card: each brings back the chip it was picked from. */
  returns: number;
  isCardOpen: boolean; // A pick's cards are up: its chip is kept for the way back.
  /** A wide map, where emptying the field brings the first card back (frame 12). */
  isFloating: boolean;
  hotspots: readonly Hotspot[];
  recents: RecentPicks;
  landmarks: { state: LandmarksState; ask: () => void; retry: () => void };
  /** Where the commuter is, read as a chip is tapped; null with location off. */
  whereNow: () => LngLat | null;
  /** The middle of the map in sight, read as a chip is tapped; null before the map is made. */
  centreNow: () => LngLat | null;
  /** The commuter's first fix since location came on; null with location off. */
  whereFix: LngLat | null;
  /** Whether a chip has somewhere to list from yet: the map made, or the commuter's fix. */
  canListNear: boolean;
  /** A row picked: opened as a result row opens it. */
  onPick: (row: CommuterResult) => void;
  /** Puts the caret back in the field, where a row's ✕ or Clear sends focus as it goes. */
  focusField: () => void;
}

/**
 * What the field shows with nothing typed (commuter search, ticket 03): the chips, and Recents or
 * the picked chip's places. Shown while the field is engaged and empty, until a pick, Escape or
 * (on a wide map) the field emptied puts it away; the field pressed or focused again (`wakes`)
 * brings it back. A chip is let go by a second tap, by typing, or once its picked place is left.
 * ↑↓ move through the rows, ↵ opens the one on, Delete takes a recent off the list. The highlight
 * stays on its place, by key, when the landmarks come in and the rows reorder.
 */
export function useBeforeTyping(inputs: BeforeTypingInputs) {
  const { query, isFloating, recents, wakes, returns, isCardOpen } = inputs;
  const listId = useId();
  const chips = useChipPick(inputs);
  const [isAway, setAway] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [seen, setSeen] = useState(query);
  const [last, setLast] = useState({ wakes, returns, isCardOpen });
  if (last.wakes !== wakes || last.returns !== returns || last.isCardOpen !== isCardOpen) {
    setLast({ wakes, returns, isCardOpen });
    // The cards closed with no way back taken: the field starts over at Recents. Not on a wake
    // while they are up: one card closing for the next gives the field its focus.
    if (last.isCardOpen && !isCardOpen && last.returns === returns) chips.letGo();
    if (last.wakes !== wakes || last.returns !== returns) setAway(false);
  }
  if (seen !== query) {
    setSeen(query);
    setActiveKey(null);
    if (query !== '') chips.letGo();
    if (query !== '') setAway(false);
    // Emptied for a chip tapped under "No place called…", its places show instead.
    else if (isFloating && !chips.picked) setAway(true);
  }
  const isShown = query === '' && inputs.isEngaged && !isAway;
  const rows = chips.picked
    ? chips.places.map(rowOfChipPlace).map((row) => ({ key: resultKey(row), row }))
    : recents.listed.map(({ recent, row }) => ({ key: recent.key, row }));
  const activeIndex = isShown ? rows.findIndex(({ key }) => key === activeKey) : -1;

  const putAway = () => {
    setAway(true);
    chips.letGo();
    setActiveKey(null);
  };
  // A chip's place keeps its chip and its row, for the way back from its card.
  const pick = (row: CommuterResult) => {
    setAway(true);
    setActiveKey(chips.picked ? resultKey(row) : null);
    inputs.onPick(row);
  };
  const moveTo = (index: number) => {
    setActiveKey(rows[index]?.key ?? null);
    document.getElementById(resultId(listId, index))?.scrollIntoView({ block: 'nearest' });
  };

  /** The field's key, taken when the rows are showing; false: not theirs. */
  const keyDown = (event: KeyboardEvent<HTMLInputElement>): boolean => {
    if (!isShown) return false;
    const { key } = event;
    const count = rows.length;
    const hasActive = activeIndex >= 0;
    if (key === 'ArrowDown' && count > 0) moveTo(hasActive ? (activeIndex + 1) % count : 0);
    else if (key === 'ArrowUp' && count > 0) moveTo(activeIndex > 0 ? activeIndex - 1 : count - 1);
    else if (key === 'Enter' && hasActive) pick(rows[activeIndex].row);
    else if ((key === 'Delete' || key === 'Backspace') && hasActive && !chips.picked) {
      recents.forget(recents.listed[activeIndex].recent);
      // The highlight goes on to the next row, else to the one before.
      const next = activeIndex + 1 < count ? activeIndex + 1 : activeIndex - 1;
      setActiveKey(next >= 0 ? rows[next].key : null);
    } else if (key === 'Escape') putAway();
    else return false;
    // The field's own key: taken here, so the card behind the field does not act on it too.
    event.preventDefault();
    return true;
  };

  return {
    listId,
    isShown,
    picked: chips.picked,
    places: chips.places,
    placesSource: chips.source,
    canListNear: inputs.canListNear,
    recents,
    /** What a screen reader hears: the chip's count, or the last change to Recents. */
    notice: chips.notice ?? recents.notice,
    activeIndex,
    /** The row the last pick was made from: a chip's place, else Recents' first, where a pick goes. */
    pickedIndex: chips.picked
      ? Math.max(
          rows.findIndex(({ key }) => key === activeKey),
          0,
        )
      : 0,
    /** The listbox's id while it lists rows: the field's aria-controls. */
    shownListId: isShown && rows.length > 0 ? listId : undefined,
    pick,
    keyDown,
    focusField: inputs.focusField,
    clear: () => {
      setActiveKey(null);
      recents.clear();
    },
    toggleChip: (kind: ChipKind) => {
      setActiveKey(null);
      chips.toggle(kind);
    },
  };
}

/** What the page's search reads of it (useBeforeTyping). */
export type BeforeTypingState = ReturnType<typeof useBeforeTyping>;

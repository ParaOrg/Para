import { useId, useState, type KeyboardEvent } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { resultId } from './place-search-results';
import {
  chipNeedsLandmarks,
  chipPlaces,
  rowOfChipPlace,
  SEARCH_CHIPS,
  type ChipKind,
  type ChipPlace,
} from './search-chips';
import type { SearchRow } from './search-rows';
import type { LandmarksState } from './use-landmarks';
import type { RecentPicks } from './use-recent-picks';
import type { Hotspot } from '../model/hotspots';

interface BeforeTypingInputs {
  query: string;
  /** Focus in the field or in what it shows, or a phone's sheet the field has raised. */
  isEngaged: boolean;
  /** Counts the field pressed or focused: each brings back what a pick or Escape put away. */
  wakes: number;
  /** A wide map, where emptying the field brings the first card back (frame 12). */
  isFloating: boolean;
  hotspots: readonly Hotspot[];
  recents: RecentPicks;
  landmarks: { state: LandmarksState; ask: () => void; retry: () => void };
  /** Where a chip lists from, read as it is tapped: the commuter, else the middle in sight. */
  chipFrom: () => LngLat | null;
  /** A row picked: opened as a result row opens it (usePlaceSearch's handlePick). */
  onPick: (row: SearchRow) => void;
  /** Puts the caret back in the field, where Clear sends the keyboard's focus as it goes. */
  focusField: () => void;
}

/**
 * What the field shows with nothing typed (commuter search, ticket 03): the chips, and Recents or
 * the picked chip's places. Shown while the field is engaged and empty, until a pick, Escape or
 * (on a wide map) the field emptied puts it away; the field pressed or focused again (`wakes`)
 * brings it back. A chip is let go by a second tap or by typing. ↑↓ move through the rows, ↵ opens
 * the one on, Delete takes a recent off the list.
 */
export function useBeforeTyping(inputs: BeforeTypingInputs) {
  const { query, isFloating, hotspots, recents, landmarks } = inputs;
  const listId = useId();
  const [isAway, setAway] = useState(false);
  const [picked, setPicked] = useState<{ kind: ChipKind; from: LngLat } | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [seen, setSeen] = useState(query);
  const [wakes, setWakes] = useState(inputs.wakes);
  if (wakes !== inputs.wakes) {
    setWakes(inputs.wakes);
    setAway(false);
  }
  if (seen !== query) {
    setSeen(query);
    setActiveIndex(-1);
    if (query !== '') setPicked(null);
    if (query !== '') setAway(false);
    else if (isFloating) setAway(true);
  }
  const isShown = query === '' && inputs.isEngaged && !isAway;
  const marks = landmarks.state.status === 'ready' ? landmarks.state.landmarks.landmarks : [];
  const places: ChipPlace[] = picked ? chipPlaces(picked.kind, hotspots, marks, picked.from) : [];
  const count = picked ? places.length : recents.listed.length;
  const hasActive = isShown && activeIndex >= 0 && activeIndex < count;

  const putAway = () => {
    setAway(true);
    setPicked(null);
    setActiveIndex(-1);
  };
  const pick = (row: SearchRow) => {
    putAway();
    inputs.onPick(row);
  };
  const moveTo = (index: number) => {
    setActiveIndex(index);
    document.getElementById(resultId(listId, index))?.scrollIntoView({ block: 'nearest' });
  };

  /** The field's key, taken when the rows are showing; false: not theirs. */
  const keyDown = (event: KeyboardEvent<HTMLInputElement>): boolean => {
    if (!isShown) return false;
    const { key } = event;
    if (key === 'ArrowDown' && count > 0) moveTo(hasActive ? (activeIndex + 1) % count : 0);
    else if (key === 'ArrowUp' && count > 0) moveTo(activeIndex > 0 ? activeIndex - 1 : count - 1);
    else if (key === 'Enter' && hasActive)
      pick(picked ? rowOfChipPlace(places[activeIndex]) : recents.listed[activeIndex].row);
    else if ((key === 'Delete' || key === 'Backspace') && hasActive && !picked) {
      recents.forget(recents.listed[activeIndex].recent);
      setActiveIndex(Math.min(activeIndex, count - 2));
    } else if (key === 'Escape') putAway();
    else return false;
    // The field's own key: taken here, so the card behind the field does not act on it too.
    event.preventDefault();
    return true;
  };

  return {
    listId,
    isShown,
    picked: picked?.kind ?? null,
    places,
    /** The landmark file as the picked chip needs it: null for Terminals, which needs none. */
    placesSource: picked && chipNeedsLandmarks(picked.kind) ? landmarks : null,
    recents,
    /** What a screen reader hears: the chip's count, or the last change to Recents. */
    notice: picked
      ? chipNotice(picked.kind, places.length, inputs.landmarks.state)
      : recents.notice,
    activeIndex: hasActive ? activeIndex : -1,
    /** The listbox's id while it lists rows: the field's aria-controls. */
    shownListId: isShown && count > 0 ? listId : undefined,
    pick,
    keyDown,
    /** Empties Recents; `hadFocus`: Clear was the keyboard's, which goes back to the field. */
    clear: (hadFocus: boolean) => {
      setActiveIndex(-1);
      recents.clear();
      if (hadFocus) inputs.focusField();
    },
    toggleChip: (kind: ChipKind) => {
      setActiveIndex(-1);
      if (picked?.kind === kind) {
        setPicked(null);
        return;
      }
      const from = inputs.chipFrom();
      if (!from) return;
      setPicked({ kind, from });
      if (chipNeedsLandmarks(kind)) landmarks.ask();
    },
  };
}

/** A picked chip's count as a screen reader hears it, once its places are in. */
function chipNotice(kind: ChipKind, count: number, state: LandmarksState): string {
  const label = SEARCH_CHIPS.find((chip) => chip.kind === kind)?.label ?? '';
  if (chipNeedsLandmarks(kind) && state.status === 'loading') return '';
  // A failed file is no "0 near": said as the line under the rows says it.
  if (chipNeedsLandmarks(kind) && state.status === 'failed')
    return 'Landmarks didn’t load. Para’s own places still show.';
  return `${count} ${label.toLowerCase()} near, nearest first`;
}

/** What the page's search reads of it (useBeforeTyping). */
export type BeforeTypingState = ReturnType<typeof useBeforeTyping>;

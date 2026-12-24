import { useLayoutEffect, type KeyboardEvent } from 'react';

import type { SearchPick } from './use-search-pick';

/** The field's keys that go on with the search, so back to its results: a letter starts it over. */
const BACK_KEYS = ['ArrowDown', 'ArrowUp', 'Enter', 'Escape'];

interface BackInputs {
  /** The list a pick put away, open again (useClosingList). */
  openList: () => void;
  /** The row the pick was made from, where the focus goes (useBackToResults). */
  rowId: string;
  goBack: (rowId: string, isFromKeyboard: boolean) => void;
  /** A route's cards closed. */
  onCloseCards: () => void;
}

/**
 * The ways back to the results from what was picked in them. A place's card: its ✕, Escape and
 * Back, which the page calls through `showResultsRef` (useSearchPick), and the field's own keys on
 * a wide map (`keyDown`: true, the key was taken). A route's cards: "‹ Results" (`leaveCards`).
 */
export function usePickBack(
  { picked, back, showResultsRef }: SearchPick,
  { openList, rowId, goBack, onCloseCards }: BackInputs,
) {
  const showResults = (isFromKeyboard: boolean) => {
    openList();
    goBack(rowId, isFromKeyboard);
  };
  useLayoutEffect(() => {
    showResultsRef.current = showResults;
    return () => {
      showResultsRef.current = null;
    };
  });
  return {
    keyDown: (event: KeyboardEvent<HTMLInputElement>): boolean => {
      if (!picked || !BACK_KEYS.includes(event.key)) return false;
      event.preventDefault();
      back(true);
      return true;
    },
    leaveCards: (isFromKeyboard: boolean) => {
      onCloseCards();
      showResults(isFromKeyboard);
    },
  };
}

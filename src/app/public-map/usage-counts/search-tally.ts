/** How long the words rest before they are a search, and how many letters make one (KPI 4). */
export const REST_MS = 1000;
const LETTERS_MIN = 2;

interface SearchNow {
  /** What is typed, trimmed. It stays here: only whether it found something is ever told. */
  words: string;
  /** Nothing matched these very words, every source having answered. */
  hasNoMatch: boolean;
  /** Kinds of ride are filtered out, which may be why nothing matched. */
  isFiltered: boolean;
}

export interface SearchTally {
  /** The field is open, and this is what it holds now. */
  hear: (now: SearchNow) => void;
  /** Something found was picked. */
  pick: () => void;
  /** The page is out of sight: the search counts now, as it may never come back. */
  leave: () => void;
  /** The field is closed. */
  end: () => void;
}

/**
 * One opening of the search field is one search, once 2 letters or more rested in it for a second.
 * It found nothing if nothing matched the last words that rested, and nothing was picked. Opened
 * again on the words it closed with, as the way back from a pick is, it is no new search.
 */
export function createSearchTally(onSearch: (hasFound: boolean) => void): SearchTally {
  let now: SearchNow = { words: '', hasNoMatch: false, isFiltered: false };
  let timer: ReturnType<typeof setTimeout> | undefined;
  let rested: { words: string; hasNoMatch: boolean } | null = null;
  /** What the field held as its last search ended. */
  let searched: string | null = null;
  let hasPicked = false;
  let isCounted = false;

  const leave = () => {
    if (!rested || isCounted) return;
    isCounted = true;
    onSearch(hasPicked || !rested.hasNoMatch);
  };
  return {
    hear: (next) => {
      const isSame = next.words === now.words;
      now = next;
      if (rested?.words === next.words && !next.isFiltered) rested.hasNoMatch = next.hasNoMatch;
      if (next.words === '') searched = null;
      if (isSame) return;
      clearTimeout(timer);
      if (next.words === searched) return;
      searched = null;
      if (next.words.length < LETTERS_MIN) return;
      timer = setTimeout(() => {
        if (!now.isFiltered) rested = { words: now.words, hasNoMatch: now.hasNoMatch };
      }, REST_MS);
    },
    pick: () => {
      // With nothing rested there is no search for it to end: a pick from Recents.
      if (rested) hasPicked = true;
    },
    leave,
    end: () => {
      clearTimeout(timer);
      leave();
      if (rested) searched = now.words;
      now = { ...now, words: '' };
      rested = null;
      hasPicked = false;
      isCounted = false;
    },
  };
}

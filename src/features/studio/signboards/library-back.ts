import { useEffect, useRef, useSyncExternalStore } from 'react';

import type { LibraryScreen } from './use-signboard-library';

// The open library's step back, for the browser's Back: the page takes it before its cards
// (useRouteCards' `ownCard`), as it takes a draft's card. The library stands deep in the card it
// was opened from, and one at most is open.

interface LibraryBack {
  close: () => void;
}

let openBack: LibraryBack | null = null;
const listeners = new Set<() => void>();

function setOpenBack(next: LibraryBack | null): void {
  openBack = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What Back does while the library is open: one step back in it. Null while it is closed. */
export function useLibraryBack(): LibraryBack | null {
  return useSyncExternalStore(subscribe, () => openBack);
}

/** While the library is mounted on `screen`, the browser's Back runs `onBack`. */
export function useBackSteps(screen: LibraryScreen, onBack: () => void): void {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  // Said anew for each screen: a Back takes the page's history entry, and the page puts it back as
  // it hears that something is still open.
  useEffect(() => {
    const own = { close: () => latest.current() };
    setOpenBack(own);
    return () => {
      if (openBack === own) setOpenBack(null);
    };
  }, [screen]);
}

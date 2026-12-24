import { useState } from 'react';

/** One screen of the library: its list, one signboard, or a new one. */
export type LibraryScreen =
  { name: 'list' } | { name: 'signboard'; signboardId: string } | { name: 'new' };

/** The way into the library from a route's card. */
export interface SignboardLibraryDoor {
  /** All signboards. */
  openAll: () => void;
  /** Add a signboard: a new one, switched on for the way on show once saved. */
  openNew: () => void;
}

/** The library as its panel holds it open. */
export interface OpenLibrary extends SignboardLibraryDoor {
  /** The screen on show; null while it is closed. */
  screen: LibraryScreen | null;
  /** The screen on show was opened straight from the card: what it ends in is the card's. */
  isFromCard: boolean;
  openSignboard: (signboardId: string) => void;
  /** A signboard in the place of the screen on show. */
  replaceWith: (signboardId: string) => void;
  /** One step back: the list from a signboard, the card from the list. */
  back: () => void;
  close: () => void;
}

/** The signboard library over a route's card: closed, or the screens opened, the last on show. */
export function useSignboardLibrary(): OpenLibrary {
  const [screens, setScreens] = useState<readonly LibraryScreen[]>([]);
  const open = (screen: LibraryScreen) => setScreens((now) => [...now, screen]);
  return {
    screen: screens.at(-1) ?? null,
    isFromCard: screens.length === 1,
    openAll: () => open({ name: 'list' }),
    openNew: () => open({ name: 'new' }),
    openSignboard: (signboardId) => open({ name: 'signboard', signboardId }),
    replaceWith: (signboardId) =>
      setScreens((now) => [...now.slice(0, -1), { name: 'signboard', signboardId }]),
    back: () => setScreens((now) => now.slice(0, -1)),
    close: () => setScreens([]),
  };
}

import { useState } from 'react';

/** One screen of the library: its list, one signboard, or a new one. */
export type LibraryScreen =
  { name: 'list' } | { name: 'signboard'; signboardId: string } | { name: 'new' };

/** A change to a way's boards that was not made. */
export interface SwitchRefusal {
  directionId: string;
  /** The files of the board it was about. */
  fileNames: readonly string[];
  /** What was not done, and why. */
  text: string;
}

/** The way into the library from a route's card, and what the two of them share. */
export interface SignboardLibraryDoor {
  /** All signboards. */
  openAll: () => void;
  /** Add a signboard: a new one, switched on for the way on show once saved. */
  openNew: () => void;
  /** The last change to the boards, refused, wherever it was made; null once another is made. */
  refusal: SwitchRefusal | null;
  setRefusal: (refusal: SwitchRefusal | null) => void;
}

/** The library as its panel holds it open. */
export interface OpenLibrary extends SignboardLibraryDoor {
  /** The screen on show; null while it is closed. */
  screen: LibraryScreen | null;
  /** The screen on show was opened straight from the card: what it ends in is the card's. */
  isFromCard: boolean;
  /** Where the focus goes back to: the card's button that opened it, else the card's section. */
  openedFrom: readonly HTMLElement[];
  openSignboard: (signboardId: string) => void;
  /** A signboard in the place of the screen on show. */
  replaceWith: (signboardId: string) => void;
  /** One step back: the list from a signboard, the card from the list. */
  back: () => void;
  close: () => void;
}

/** The control that has the focus, then the section it stands in, which outlives it. */
function focusedNow(): HTMLElement[] {
  const focused = document.activeElement;
  if (!(focused instanceof HTMLElement)) return [];
  const section = focused.closest('section');
  return section ? [focused, section] : [focused];
}

/** The signboard library over a route's card: closed, or the screens opened, the last on show. */
export function useSignboardLibrary(): OpenLibrary {
  const [screens, setScreens] = useState<readonly LibraryScreen[]>([]);
  const [openedFrom, setOpenedFrom] = useState<readonly HTMLElement[]>([]);
  const [refusal, setRefusal] = useState<SwitchRefusal | null>(null);
  const open = (screen: LibraryScreen) => {
    // Noted as it is pressed: once the library is up, the focus is the library's own.
    if (screens.length === 0) setOpenedFrom(focusedNow());
    setScreens((now) => [...now, screen]);
  };
  return {
    screen: screens.at(-1) ?? null,
    isFromCard: screens.length === 1,
    openedFrom,
    refusal,
    setRefusal,
    openAll: () => open({ name: 'list' }),
    openNew: () => open({ name: 'new' }),
    openSignboard: (signboardId) => open({ name: 'signboard', signboardId }),
    replaceWith: (signboardId) =>
      setScreens((now) => [...now.slice(0, -1), { name: 'signboard', signboardId }]),
    back: () => setScreens((now) => now.slice(0, -1)),
    close: () => setScreens([]),
  };
}

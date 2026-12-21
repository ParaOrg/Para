import { useRef, useState, type KeyboardEvent, type RefObject } from 'react';

import type { Snap } from '@/shared/ui/sheet-gesture';

import { raisedSnapOn } from './raised-snap';
import { useIsFloating } from './use-is-floating';

/** What the search, once fetched, says of the list under the field (SearchResultsPart). */
export interface SearchCombo {
  /** The listbox's id while it shows: the field's aria-controls. */
  listId: string | undefined;
  /** The row the arrows are on: the field's aria-activedescendant. */
  activeId: string | undefined;
  /** Something stands in the first card's place: rows, "No place called…", a landmark's routes. */
  hasContent: boolean;
}

/** The search's own handling of the field, once fetched: the field passes its letters and keys on. */
export interface SearchKeys {
  change: (text: string) => void;
  keyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

const NO_COMBO: SearchCombo = { listId: undefined, activeId: undefined, hasContent: false };

/**
 * The commuter's search field and what hangs on it, held by the page: the field is drawn before
 * any search code is fetched (in a phone's first card, or the wide map's panel), and the search
 * (SearchResultsPart) is fetched on its first focus, then answers through `keysRef` and `onCombo`.
 * On a phone a press, a focus or a letter typed raises the first card's sheet (`raised`, its
 * numeric snap), and Cancel, a pick or a card opening lowers it again.
 */
export function useSearchField(isCardOpen: boolean, host: RefObject<HTMLElement | null>) {
  const isFloating = useIsFloating(host);
  const [query, setQuery] = useState('');
  const [isAsked, setAsked] = useState(false);
  // Raised: the snap a phone's NearbySheet takes then (null: not measured, it keeps its own).
  const [raised, setRaised] = useState<{ snap: number | null } | null>(null);
  const [isFocused, setFocused] = useState(false);
  const [combo, setCombo] = useState<SearchCombo>(NO_COMBO);
  const [bodyAt, setBodyAt] = useState<HTMLElement | null>(null);
  const keysRef = useRef<SearchKeys | null>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  // Focus given back to the field by Cancel from the keyboard: it does not raise the sheet again.
  const isReturningFocus = useRef(false);
  // A card opening lowers the first card's sheet, as a pick does, and takes the field, unblurred.
  if (isCardOpen && raised) setRaised(null);
  if (isCardOpen && isFocused) setFocused(false);

  const change = (text: string) => {
    if (keysRef.current) keysRef.current.change(text);
    else setQuery(text);
  };
  const lower = (focus: 'keep' | 'blur' | 'return') => {
    setRaised(null);
    if (focus === 'blur') fieldRef.current?.blur();
    if (focus !== 'return') return;
    isReturningFocus.current = true;
    fieldRef.current?.focus();
    isReturningFocus.current = false;
  };
  // Pressed, focused or typed in on a phone: its sheet rises to 56, once.
  const raise = (field: HTMLElement) => {
    if (isFloating || raised) return;
    setRaised({ snap: raisedSnapOn(field.closest('[data-dock-host]')) });
  };

  return {
    /** The wide map's panel holds the field (`@float:`), not a phone's first card. */
    isFloating,
    query,
    setQuery,
    isAsked,
    isRaised: raised !== null,
    raisedSnap: raised?.snap ?? null,
    /** A phone's field raised or focused: its first card stays, though routes near come or go. */
    isHeld: !isFloating && !isCardOpen && (raised !== null || isFocused),
    /**
     * A first card's height (NearbySheet's): raised while the field is, at the share of the map
     * 56 under the status bar; dragged then, it rests where it is let go, no longer raised.
     */
    sheetHeight: (snap: Snap, onSnap: (to: Snap) => void) =>
      raised
        ? {
            snap: raised.snap ?? snap,
            onSnap: (to: Snap) => {
              setRaised(null);
              onSnap(to);
            },
          }
        : { snap, onSnap },
    combo,
    /** The search's list as it changes, unchanged ones let be (no render for them). */
    onCombo: (next: SearchCombo) =>
      setCombo((last) =>
        last.listId === next.listId &&
        last.activeId === next.activeId &&
        last.hasContent === next.hasContent
          ? last
          : next,
      ),
    keysRef,
    fieldRef,
    /** Where the search draws its list: the raised sheet's body, or the wide map's panel. */
    bodyAt,
    setBodyAt,
    /** Cancel: the field emptied, the sheet down; focus back on it from the keys, let go from a tap. */
    cancel: (isFromKeyboard: boolean) => {
      change('');
      lower(isFromKeyboard ? 'return' : 'blur');
    },
    /** A pick made: the sheet goes back down, the phone's keyboard with it. */
    afterPick: () => lower(isFloating ? 'keep' : 'blur'),
    /** Focus back on the field once what had it is gone ("Hide boundary"), the sheet left down. */
    returnFocus: () => lower('return'),
    field: {
      ref: fieldRef,
      value: query,
      onChange: (event: { currentTarget: HTMLInputElement }) => {
        raise(event.currentTarget);
        change(event.currentTarget.value);
      },
      onClear: () => change(''),
      // Focused already (after Escape, or Cancel from the keys), a press brings no focus event.
      onPointerDown: (event: { currentTarget: HTMLElement }) => raise(event.currentTarget),
      onFocus: (event: { currentTarget: HTMLElement }) => {
        setAsked(true);
        setFocused(true);
        if (!isReturningFocus.current) raise(event.currentTarget);
      },
      onBlur: () => setFocused(false),
      onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
        keysRef.current?.keyDown(event);
        // Nothing typed, Escape lowers a raised sheet as Cancel does, the focus kept.
        if (event.key === 'Escape' && query === '' && raised) lower('keep');
      },
      role: 'combobox',
      'aria-expanded': combo.listId !== undefined,
      'aria-controls': combo.listId,
      'aria-activedescendant': combo.activeId,
      'aria-autocomplete': 'list',
      autoComplete: 'off',
      enterKeyHint: 'search',
      spellCheck: false,
    } as const,
  };
}

/** The page's search field and its search (useSearchField). */
export type SearchField = ReturnType<typeof useSearchField>;

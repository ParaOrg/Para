import { useRef, useState, type KeyboardEvent, type RefObject } from 'react';

import type { Snap } from '@/shared/ui/sheet-gesture';

import { useIsFloating } from './map-width';
import { raisedSnapOn } from './raised-snap';
import { NO_COMBO, type SearchCombo, type SearchKeys } from './search-combo';
import type { SearchPick } from './use-search-pick';

/**
 * The commuter's search field and what hangs on it, held by the page: the field is drawn before
 * any search code is fetched (in a phone's first card, or the wide map's panel), and the search
 * (SearchResultsPart) is fetched on its first focus, then answers through `keysRef` and `onCombo`.
 * On a phone a tap, a focus or a letter typed raises the first card's sheet (`raised`, its
 * numeric snap), and Cancel, a pick or a card opening lowers it again. While a picked place's card
 * is open the field says its name; pressed then, on a wide map, it goes back to what was typed.
 */
export function useSearchField(
  isCardOpen: boolean,
  host: RefObject<HTMLElement | null>,
  { picked, back }: Pick<SearchPick, 'picked' | 'back'>,
) {
  const isFloating = useIsFloating(host);
  const [query, setQuery] = useState('');
  const [isAsked, setAsked] = useState(false);
  // Raised: the snap a phone's NearbySheet takes then (null: not measured, it keeps its own).
  const [raised, setRaised] = useState<{ snap: number | null } | null>(null);
  const [isFocused, setFocused] = useState(false);
  const [combo, setCombo] = useState<SearchCombo>(NO_COMBO);
  const [bodyAt, setBodyAt] = useState<HTMLElement | null>(null);
  const [headAt, setHeadAt] = useState<HTMLElement | null>(null);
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
    isCardOpen,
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
    /** Where it draws "‹ Results": over the cards of a route picked in it, while they are up. */
    headAt,
    setHeadAt,
    /** Cancel: the field emptied, the sheet down; focus back on it from the keys, let go from a tap. */
    cancel: (isFromKeyboard: boolean) => {
      change('');
      lower(isFromKeyboard ? 'return' : 'blur');
    },
    /** A pick made: the sheet goes back down, the phone's keyboard with it. */
    afterPick: () => lower(isFloating ? 'keep' : 'blur'),
    /** "‹ Results", or a chip under "No place called…": a phone's sheet raised again. */
    raiseAgain: () => {
      if (!isFloating) setRaised({ snap: raisedSnapOn(host.current) });
    },
    field: {
      ref: fieldRef,
      value: picked?.name ?? query,
      onChange: (event: { currentTarget: HTMLInputElement }) => {
        raise(event.currentTarget);
        change(event.currentTarget.value);
      },
      onClear: () => change(''),
      onPointerDown: () => {
        if (picked) back();
      },
      // Focused already (after Escape, or Cancel from the keys), a tap brings no focus event. A tap,
      // not a press: a finger that drags the sheet up by the field is not asking to search.
      onClick: (event: { currentTarget: HTMLElement }) => {
        if (!picked) raise(event.currentTarget);
      },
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

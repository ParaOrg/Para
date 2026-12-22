import { useEffect, useState, type RefObject } from 'react';

/**
 * Whether focus is in the search field or in what it shows under it (`bodyAt`): Tab from the
 * field to a chip or to Clear keeps the search open. `wakes` counts the field pressed or focused,
 * so what it shows with nothing typed comes back after a pick put it away; `presses`, the field
 * pressed alone, so a list put away comes back, and not as focus is only given back to it.
 */
export function useSearchFocus(
  field: RefObject<HTMLInputElement | null>,
  bodyAt: HTMLElement | null,
) {
  // In at first: the search is fetched as the field takes focus.
  const [isIn, setIn] = useState(true);
  const [wakes, setWakes] = useState(0);
  const [presses, setPresses] = useState(0);

  useEffect(() => {
    // The field read as each event comes: a phone's first card can draw it afresh.
    const isField = (node: EventTarget | null) =>
      node instanceof Node && !!field.current?.contains(node);
    const isInside = (node: EventTarget | null) =>
      isField(node) || (node instanceof Node && !!bodyAt?.contains(node));
    const handleFocusIn = (event: FocusEvent) => {
      setIn(isInside(event.target));
      if (isField(event.target)) setWakes((count) => count + 1);
    };
    // Where focus goes is known as it leaves: none (a tap on the map) lets the search go.
    const handleFocusOut = (event: FocusEvent) => setIn(isInside(event.relatedTarget));
    const handlePress = (event: PointerEvent) => {
      if (!isField(event.target)) return;
      setWakes((count) => count + 1);
      setPresses((count) => count + 1);
    };
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    document.addEventListener('pointerdown', handlePress);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      document.removeEventListener('pointerdown', handlePress);
    };
  }, [field, bodyAt]);

  return { isIn, wakes, presses };
}

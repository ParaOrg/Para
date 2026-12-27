import { useState, type FocusEvent } from 'react';

/**
 * Whether focus is anywhere inside an element: the handlers go on the element itself. Focus
 * moving between its own parts (the field, a chip, Clear all) keeps it in.
 */
export function useFocusWithin() {
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  return {
    isFocusWithin,
    handleFocus: () => setIsFocusWithin(true),
    handleBlur: (event: FocusEvent<HTMLElement>) => {
      const next = event.relatedTarget;
      if (!(next instanceof Node) || !event.currentTarget.contains(next)) setIsFocusWithin(false);
    },
  };
}

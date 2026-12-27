import { useEffect, useRef, useState } from 'react';

/** What a map tool opens a card of. */
export type ToolCardName = 'design' | 'shortcuts';

/**
 * Which of the map tools' cards is open, one at a time, and its ways out: its tool again, ✕,
 * Escape, and a press anywhere else, which leaves the focus where the press put it. The others
 * hand it back to the tool. Its root holds the tools and the card.
 */
export function useToolCard() {
  const [open, setOpen] = useState<ToolCardName | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // The keyboard goes back where it was: on the tool that opened the card.
  const close = () => {
    rootRef.current
      ?.querySelector<HTMLElement>('[aria-haspopup="dialog"][aria-expanded="true"]')
      ?.focus();
    setOpen(null);
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const inside =
        event.target instanceof Element
          ? event.target.closest('[role="dialog"], [aria-haspopup="dialog"]')
          : null;
      if (inside && rootRef.current?.contains(inside)) return;
      setOpen(null);
    };
    // Heard first, on the way down, so only the card closes and not the one under it. Not while a
    // page covers the map (an inert subtree): that Escape is the page's.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || rootRef.current?.closest('[inert]')) return;
      event.stopPropagation();
      closeRef.current();
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen]);

  return {
    open,
    rootRef,
    close,
    toggle: (name: ToolCardName) => (open === name ? close() : setOpen(name)),
  };
}

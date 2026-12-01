import { useEffect, useRef, useState } from 'react';

/**
 * A menu or popover under the button that opens it, both inside one anchor (`anchorRef`, the
 * button first): a press outside the anchor, or the focus leaving it, closes it. Escape closes it
 * alone, with the focus back on its button: the Escape is taken (`preventDefault`) inside the
 * anchor, so a drawer under it stays open. Focus moves into it as it opens (the control marked
 * `data-autofocus`), so a keyboard can use it at once.
 */
export function usePopover() {
  const [isOpen, setIsOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!isOpen || !anchor) return;
    anchor.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && anchor.contains(event.target)) return;
      setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      setIsOpen(false);
      anchor.querySelector('button')?.focus();
    };
    const handleFocusOut = (event: FocusEvent) => {
      // No next target: the window lost the focus, or a press landed on nothing focusable.
      if (!(event.relatedTarget instanceof Node) || anchor.contains(event.relatedTarget)) return;
      setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    anchor.addEventListener('keydown', handleKeyDown);
    anchor.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      anchor.removeEventListener('keydown', handleKeyDown);
      anchor.removeEventListener('focusout', handleFocusOut);
    };
  }, [isOpen]);

  return {
    isOpen,
    anchorRef,
    toggle: () => setIsOpen((wasOpen) => !wasOpen),
    /** Closes it and gives the focus back to its button. */
    close: () => {
      setIsOpen(false);
      anchorRef.current?.querySelector('button')?.focus();
    },
  };
}

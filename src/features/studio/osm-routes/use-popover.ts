import { useEffect, useRef, useState } from 'react';

import { useEscape } from '@/shared/hooks/use-escape';

/**
 * A menu or popover under the button that opens it, both inside one anchor (`anchorRef`, the
 * button first): a press outside the anchor closes it, and Escape closes it with the focus back
 * on its button. Focus moves into it as it opens (the control marked `data-autofocus`), so a
 * keyboard can use it at once.
 */
export function usePopover() {
  const [isOpen, setIsOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    anchorRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && anchorRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  const close = () => {
    setIsOpen(false);
    anchorRef.current?.querySelector('button')?.focus();
  };
  useEscape(close, isOpen);

  return {
    isOpen,
    anchorRef,
    toggle: () => setIsOpen((wasOpen) => !wasOpen),
    open: () => setIsOpen(true),
    /** Closes it and gives the focus back to its button. */
    close,
  };
}

export type Popover = ReturnType<typeof usePopover>;

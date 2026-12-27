import { useEffect, useRef, type RefObject } from 'react';

/**
 * The focus back on what opened a panel, once the panel has gone: the opener was out of sight under
 * it, so the panel could not remember it.
 */
export function useReturnFocus<TElement extends HTMLElement>(
  isOpen: boolean,
): RefObject<TElement | null> {
  const openerRef = useRef<TElement>(null);
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    if (wasOpen.current && !isOpen) openerRef.current?.focus({ preventScroll: true });
    wasOpen.current = isOpen;
  }, [isOpen]);
  return openerRef;
}

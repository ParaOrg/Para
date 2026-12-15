import { useEffect, useState } from 'react';

/** Open by a press; dismissed by Escape, which also hides it under the pointer until it leaves. */
type ToggletipState = 'closed' | 'open' | 'dismissed';

/**
 * A toggletip's state, after the APG's toggletip (a button that shows a note): a press, Enter or
 * Space opens or closes it, and so does the pointer resting on the button or the note. Escape
 * closes it, a press outside too. Whatever shows it, it stays while the pointer is over it, and
 * Escape hides it (WCAG 1.4.13). `rootRef` takes the element holding the button and the note.
 */
export function useToggletip() {
  const [state, setState] = useState<ToggletipState>('closed');
  const [isHovered, setIsHovered] = useState(false);
  // Held as state, not a ref: the listeners below read it, and nothing reads it while rendering.
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const isOpen = state === 'open';
  const isShown = isOpen || (state === 'closed' && isHovered);

  useEffect(() => {
    if (!isShown) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setState('dismissed');
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && root?.contains(event.target)) return;
      setState('closed');
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isShown, root]);

  return {
    rootRef: setRoot,
    /** Opened by a press: what the live region says. */
    isOpen,
    /** Shown, by a press or the pointer. */
    isShown,
    /** Whether the pointer showed it, which waits delay/tooltip first. */
    isByPointer: isShown && !isOpen,
    toggle: () => setState((now) => (now === 'open' ? 'closed' : 'open')),
    rootProps: {
      onPointerEnter: () => setIsHovered(true),
      onPointerLeave: () => {
        setIsHovered(false);
        setState((now) => (now === 'dismissed' ? 'closed' : now));
      },
    },
  };
}

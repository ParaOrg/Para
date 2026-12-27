import { useCallback, useSyncExternalStore } from 'react';

import { MOVE_HINT, MOVE_HINT_KEYS } from './entry-point-words';
import { markId } from './use-focus-after';

/** Whether the element of this id has the focus. */
function useHasFocus(id: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    document.addEventListener('focusin', onChange);
    document.addEventListener('focusout', onChange);
    return () => {
      document.removeEventListener('focusin', onChange);
      document.removeEventListener('focusout', onChange);
    };
  }, []);
  return useSyncExternalStore(subscribe, () => document.activeElement?.id === id);
}

interface MoveHintProps {
  /** The entry point selected, by its id. */
  id: string;
}

/**
 * How to move the entry point selected. Its keys are named only while its sign has the focus: on
 * its row's choice, the arrows choose. Each sign says them itself (EntryPointMarks).
 */
export function MoveHint({ id }: MoveHintProps) {
  const isOnSign = useHasFocus(markId(id));
  return (
    <p
      aria-hidden
      className="rounded-full bg-para-surface-inverse px-3.5 py-2 text-sm/5 font-medium text-para-text-inverse"
    >
      {isOnSign ? MOVE_HINT_KEYS : MOVE_HINT}
    </p>
  );
}

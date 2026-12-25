import { useEffect, useRef, type RefObject } from 'react';

/** The attribute a signboard's row carries its id in, for its switch to be found by. */
export const SIGNBOARD_ROW = 'data-signboard';

/**
 * Keeps the keyboard's place as a signboard is switched: its row leaves one list for the other, or
 * goes, and takes the focus with it. The focus lost, it goes to the signboard's switch where it is
 * now, or to the section itself. `follow` names the signboard as it is switched.
 */
export function useSwitchFocus(section: RefObject<HTMLElement | null>) {
  const followed = useRef<string | null>(null);
  // Every render: which one takes the row away is the list's to say.
  useEffect(() => {
    const id = followed.current;
    if (id === null || document.activeElement !== document.body) return;
    followed.current = null;
    const row = section.current?.querySelector(`[${SIGNBOARD_ROW}="${CSS.escape(id)}"]`);
    const target = row?.querySelector<HTMLElement>('[role="switch"]') ?? section.current;
    target?.focus({ preventScroll: true });
  });
  return (signboardId: string) => {
    followed.current = signboardId;
  };
}

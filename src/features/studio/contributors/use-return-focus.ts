import { useEffect, useRef } from 'react';

/**
 * For the list as it comes back from an opened recording: the focus goes to that recording's row,
 * or to the list's heading where the row has gone (hidden, deleted, or filtered out). Null on the
 * first opening, which leaves the focus where it was.
 */
export function useReturnFocus(returnToId: string | null) {
  const listRef = useRef<HTMLDivElement>(null);
  const returnToIdAtOpen = useRef(returnToId);
  useEffect(() => {
    const id = returnToIdAtOpen.current;
    if (id === null) return;
    const rows = listRef.current?.querySelectorAll<HTMLElement>('[data-recording]') ?? [];
    const row = Array.from(rows).find((r) => r.dataset.recording === id);
    (row ?? listRef.current?.querySelector('h2'))?.focus();
  }, []);
  return listRef;
}

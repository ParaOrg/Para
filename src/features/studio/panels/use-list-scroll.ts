import { useEffect, useRef, type RefObject } from 'react';

/** The attribute a row of the points list names its point with, for the scroll below. */
export const ROW_POINT = 'data-row-point';

/**
 * Keeps the points list where the drawing is: a point just added at its end in sight, and the point just
 * selected on the map. Only the list scrolls, never the form around it.
 */
export function useListScroll(
  count: number,
  selected: number | null,
): RefObject<HTMLOListElement | null> {
  const listRef = useRef<HTMLOListElement>(null);
  const countBefore = useRef(count);

  useEffect(() => {
    const list = listRef.current;
    if (list && count === countBefore.current + 1) list.scrollTop = list.scrollHeight;
    countBefore.current = count;
  }, [count]);

  useEffect(() => {
    const list = listRef.current;
    const row = selected === null ? null : list?.querySelector(`[${ROW_POINT}="${selected}"]`);
    if (!list || !row) return;
    const [box, at] = [list.getBoundingClientRect(), row.getBoundingClientRect()];
    if (at.top < box.top) list.scrollTop += at.top - box.top;
    else if (at.bottom > box.bottom) list.scrollTop += at.bottom - box.bottom;
  }, [selected]);

  return listRef;
}

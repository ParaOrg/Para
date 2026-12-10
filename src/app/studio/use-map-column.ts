import { useLayoutEffect, useState, type RefObject } from 'react';

/** Where the map's band stands across the window, in pixels. */
export interface MapColumn {
  left: number;
  width: number;
}

/**
 * The map's band's place while a page covers it, so the page's copy of the band stands exactly
 * there: beside a drawing's sidebar on a computer, the whole width on a phone. The band keeps its
 * box while hidden (visibility only). Read before the page is first painted, so its switch never
 * jumps, then again as the band or the window changes. Null while no page is open.
 */
export function useMapColumn(
  mapBandRef: RefObject<HTMLElement | null>,
  isPageOpen: boolean,
): MapColumn | null {
  const [column, setColumn] = useState<MapColumn | null>(null);

  useLayoutEffect(() => {
    const band = mapBandRef.current;
    if (!isPageOpen || !band) return;
    const read = () => {
      const box = band.getBoundingClientRect();
      // Unchanged, the same column: no render for a resize that moved nothing.
      setColumn((was) =>
        was?.left === box.left && was.width === box.width
          ? was
          : { left: box.left, width: box.width },
      );
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(band);
    window.addEventListener('resize', read);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', read);
    };
  }, [mapBandRef, isPageOpen]);

  return isPageOpen ? column : null;
}

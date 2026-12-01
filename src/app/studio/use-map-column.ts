import { useEffect, useState, type RefObject } from 'react';

/** Where the map's column stands across the window, in pixels. */
export interface MapColumn {
  left: number;
  width: number;
}

/** The map's band (studio-top-bar.tsx): its column is the map's, beside any left panel. */
const MAP_BAND = '[data-testid="studio-top-bar"]';

/**
 * The map's column while a page covers it, read off the map's own band, so the page's copy of the
 * band stands exactly where the map's does: beside a drawing's sidebar on a computer, the whole
 * width on a phone. The band keeps its box while hidden (visibility only), and is watched as the
 * window changes. Null until it is first read: the page then takes the whole width.
 */
export function useMapColumn(
  workshopRef: RefObject<HTMLElement | null>,
  isPageOpen: boolean,
): MapColumn | null {
  const [column, setColumn] = useState<MapColumn | null>(null);

  useEffect(() => {
    const band = workshopRef.current?.querySelector(MAP_BAND);
    if (!isPageOpen || !band) return;
    const read = () => {
      const box = band.getBoundingClientRect();
      setColumn({ left: box.left, width: box.width });
    };
    // A ResizeObserver answers once at the start too, so the first read needs no call here.
    const observer = new ResizeObserver(read);
    observer.observe(band);
    window.addEventListener('resize', read);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', read);
    };
  }, [workshopRef, isPageOpen]);

  return column;
}

import { createContext, type RefObject } from 'react';

/**
 * Where the map's band (StudioTopBar, inside the workshop) hands its element to StudioPages, which
 * stands a page's copy of the band in the same place and puts the focus back on its switch. A
 * context, not a prop through Workshop: the workshop has no use for it.
 */
export const MapBandContext = createContext<RefObject<HTMLDivElement | null> | null>(null);

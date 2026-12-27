import { createContext, type RefObject } from 'react';

/**
 * Where the Studio bar (StudioTopBar, inside the workshop) hands its element to StudioPages,
 * which puts the focus back on its view control when a move between the map and a page leaves
 * it nowhere. A context, not a prop through Workshop, which has no use for it beyond the same.
 */
export const MapBandContext = createContext<RefObject<HTMLElement | null> | null>(null);

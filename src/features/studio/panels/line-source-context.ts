import { createContext, type ReactNode } from 'react';

/**
 * What the drawing's panel says of the OSM or old Para route its line came from (DrawnFrom); null
 * for a line drawn from nothing. A context, not a prop: the panel is deep in the save sheets, which
 * have no use for it.
 */
export const LineSourceContext = createContext<ReactNode>(null);

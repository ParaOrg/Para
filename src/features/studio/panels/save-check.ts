import { createContext } from 'react';

/**
 * Asked before a route's or a hotspot's save writes anything: it throws, in the editor's words, when
 * the drawing may not be saved. A context, not a prop: the saves are deep in the panels, which have
 * no use for it.
 */
export const SaveCheckContext = createContext<(() => Promise<void>) | null>(null);

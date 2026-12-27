import { createContext, type ReactNode } from 'react';

import type { SmallWords } from '../common/small-words';

interface LineSource {
  /** What the panel says of it (DrawnFrom). */
  section: ReactNode;
  /** The places to check in it, for a phone's small bar; null with none. */
  toCheck: SmallWords | null;
}

/**
 * The OSM or old Para route the line being drawn came from; null for a line drawn from nothing. A
 * context, not a prop: the panel is deep in the save sheets, which have no use for it.
 */
export const LineSourceContext = createContext<LineSource | null>(null);

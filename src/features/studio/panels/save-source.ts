import { createContext } from 'react';

import type { SaveIntent } from './save-intent';

/** Where a drawing came from, as its saves need it. Both throw in the editor's words. */
export interface SaveSource {
  /** Before anything is written: throws when the drawing may not be saved. */
  check: () => Promise<void>;
  /**
   * Once the draft is stored, before it is published: records that `subjectId`, its direction or
   * its hintuan, came from there. A save stops where this throws, and pressed again it asks again.
   */
  record: (subjectId: string, intent: SaveIntent) => Promise<void>;
}

/** A context, not a prop: the saves are deep in the panels, which have no use for it. */
export const SaveSourceContext = createContext<SaveSource | null>(null);

import { createContext } from 'react';

import type { SaveIntent } from './save-intent';
import type { ContributionUse } from '../data/contributions-write';
import type { DraftRow } from '../data/review-schema';

/** A save whose draft is stored, as what it was drawn from is recorded with it. */
export interface StoredSave {
  /** Its direction or its hintuan. */
  subjectId: string;
  intent: SaveIntent;
  draft: DraftRow | undefined;
  /** What this form's saves recorded, kept by the form across them. */
  recorded: { current: readonly ContributionUse[] };
}

/** Where a drawing came from, as its saves need it. Both throw in the editor's words. */
export interface SaveSource {
  /** Before anything is written: throws when the drawing may not be saved. */
  check: () => Promise<void>;
  /**
   * Once the draft is stored, before it is published: records that its direction or its hintuan came
   * from there, and takes back what an earlier save of the form recorded and is so no longer. A
   * save stops where this throws, and pressed again it asks again.
   */
  record: (saved: StoredSave) => Promise<void>;
}

/** A context, not a prop: the saves are deep in the panels, which have no use for it. */
export const SaveSourceContext = createContext<SaveSource | null>(null);

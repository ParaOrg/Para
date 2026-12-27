import { createContext } from 'react';

import type { SaveIntent } from './save-intent';
import type { ContributionUse } from '../data/contributions-write';
import type { DraftRow } from '../data/review-schema';

/** A use of a recording, with the route or the hintuan whose draft may hold what was drawn from it. */
export interface DraftUse extends ContributionUse {
  draftOf: string;
}

/** What a save writes, and the form's memory of its saves. */
export interface SourcedSave {
  /** Its direction or its hintuan. */
  subjectId: string;
  /** Whose draft holds it: the direction's route, or the hintuan itself. */
  draftOf: string;
  /** The uses of every draft this form's saves may have stored, kept by the form across them. */
  remembered: { current: readonly DraftUse[] };
}

/** A save whose draft is stored, as what it was drawn from is recorded with it. */
export interface StoredSave extends SourcedSave {
  intent: SaveIntent;
  draft: DraftRow | undefined;
}

/** Where a drawing came from, as its saves need it. The first and the last throw in the editor's words. */
export interface SaveSource {
  /** Before anything is written: throws when the drawing may not be saved. */
  check: () => Promise<void>;
  /** As the draft is sent: remembers where it came from, as its answer may be all that is lost. */
  remember: (save: SourcedSave) => void;
  /**
   * Once the draft is stored, before it is published: records that its direction or its hintuan came
   * from there, and brings the uses of the form's earlier saves up to date (recordUses). A
   * save stops where this throws, and pressed again it asks again.
   */
  record: (saved: StoredSave) => Promise<void>;
}

/** A context, not a prop: the saves are deep in the panels, which have no use for it. */
export const SaveSourceContext = createContext<SaveSource | null>(null);

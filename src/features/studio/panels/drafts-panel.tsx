import { useState } from 'react';

import { AlertCircleIcon } from '@/design-system/primitives/field-icons';

import { draftEntries } from './draft-entries';
import { DraftsGroup } from './drafts-group';
import { draftsWords } from './panel-small-words';
import { useStudioSession } from '../auth/use-studio-session';
import { RouteSign } from '../common/map-signs';
import { PanelEmpty } from '../common/panel-empty';
import { ReadingSheet } from '../common/reading-sheet';
import { RowsLoading } from '../common/rows-loading';
import { isAnothersDraft } from '../data/draft-lock';
import type { DraftRow } from '../data/review-schema';
import { useEditorNamesQuery } from '../data/use-editor-names-query';

const NO_NAMES: ReadonlyMap<string, string> = new Map();

interface DraftsPanelProps {
  /** Every draft; undefined until they are read. */
  drafts: readonly DraftRow[] | undefined;
  hasFailed: boolean;
  onRetry: () => void;
  /** The places' names (useDraftPlaces). */
  places: ReadonlyMap<string, string>;
  /** Kept behind what was opened from it. */
  hidden?: boolean;
  onOpen: (id: string) => void;
  onClose: () => void;
}

/** The drafts by name (Figma I1), the editor's own and the others', each opening as its mark does. */
export function DraftsPanel({
  drafts,
  hasFailed,
  onRetry,
  places,
  hidden = false,
  onOpen,
  onClose,
}: DraftsPanelProps) {
  const userId = useStudioSession()?.user.id ?? null;
  const hasOthers = !!drafts?.some((draft) => userId !== null && isAnothersDraft(draft, userId));
  const editors = useEditorNamesQuery(hasOthers).data ?? NO_NAMES;
  // As of when the panel opened: it is read for a moment, not watched.
  const [now] = useState(Date.now);
  const entries = draftEntries(drafts ?? [], { places, editors, userId, now });
  const counts = drafts && { yours: entries.yours.length, others: entries.others.length };
  const small = draftsWords({ counts, hasFailed });
  return (
    <div data-testid="drafts-panel" data-draft-list className="contents">
      <ReadingSheet
        testId="card"
        label="Drafts"
        title="Drafts"
        smallTitle={small.title}
        smallLine={small.line}
        backLabel="Back"
        onBack={onClose}
        hidden={hidden}
      >
        {!drafts && !hasFailed && <RowsLoading words="Reading the drafts…" rows={3} />}
        {!drafts && hasFailed && (
          <PanelEmpty
            tone="danger"
            icon={<AlertCircleIcon />}
            title="Drafts didn’t load"
            detail="Check your connection and try again."
            action={{ label: 'Try again', onPress: onRetry }}
          />
        )}
        {drafts?.length === 0 && (
          <PanelEmpty
            icon={<RouteSign />}
            title="No drafts"
            detail="A route or hotspot you save as a draft shows here."
          />
        )}
        <DraftsGroup title="Yours" entries={entries.yours} onOpen={onOpen} />
        <DraftsGroup title="Other editors" entries={entries.others} onOpen={onOpen} />
        {!!drafts?.length && (
          <p className="text-sm/5 text-para-text-secondary">
            Drafts are only in the studio. Commuters see them after someone approves them.
          </p>
        )}
      </ReadingSheet>
    </div>
  );
}

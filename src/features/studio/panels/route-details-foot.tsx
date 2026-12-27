import { LOOP_CLOSED_M } from '@/features/routes/model/routes';

import { ConflictFooter } from './conflict-footer';
import type { LineStatus } from './line-detail';
import { SaveFooter } from './save-footer';
import type { useSavePanel } from './use-save-panel';
import type { useStoredDraft } from './use-stored-draft';
import type { useUnpublish } from './use-unpublish';

interface RouteDetailsFootProps {
  /** The stored draft, as it is, was refused as stale: it is kept or discarded first. */
  isConflict: boolean;
  panel: ReturnType<typeof useSavePanel>;
  routeName: string;
  status: LineStatus;
  stored: ReturnType<typeof useStoredDraft>;
  unpublishing: ReturnType<typeof useUnpublish>;
  saveBlocked: string | null;
  /** Back to the line, where an ikot left open is closed. */
  onBack: () => void;
}

/** What stands at the foot of a route's details: its saves, or the ways on from a conflict. */
export function RouteDetailsFoot({
  isConflict,
  panel,
  routeName,
  status,
  stored,
  unpublishing,
  saveBlocked,
  onBack,
}: RouteDetailsFootProps) {
  const { keeping, footer } = stored;
  if (isConflict && keeping.onKeep && footer.onDiscard) {
    return (
      <ConflictFooter
        onKeep={keeping.onKeep}
        isKeeping={keeping.isKeeping}
        onDiscard={footer.onDiscard}
        draftBusy={footer.draftBusy}
      />
    );
  }
  const { refusal, isLoop, facts } = panel;
  const isOpenIkot = isLoop && refusal?.fields.length === 0 && facts.loopGapM > LOOP_CLOSED_M;
  return (
    <SaveFooter
      busyIntent={panel.busy}
      status={status}
      isUnpublishing={unpublishing.isBusy}
      onUnpublish={() => void unpublishing.unpublish(routeName)}
      saveBlocked={saveBlocked}
      refusal={refusal}
      onFixLine={isOpenIkot ? onBack : undefined}
      {...footer}
    />
  );
}

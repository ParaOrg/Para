import type { MapLibreMap } from 'maplibre-gl';

import type { DirectionRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { FormMessages } from './form-messages';
import { PublishedLine } from './published-line';
import type { useSavePanel } from './use-save-panel';
import type { useStoredDraft } from './use-stored-draft';
import type { useUnpublish } from './use-unpublish';

interface RouteMessagesProps {
  map: MapLibreMap | null;
  line: LngLat[];
  existing: DirectionRow | null;
  panel: Pick<ReturnType<typeof useSavePanel>, 'error' | 'tryAgain' | 'refusal'>;
  stored: ReturnType<typeof useStoredDraft>;
  unpublishing: ReturnType<typeof useUnpublish>;
  saveBlocked: string | null;
  /** The form's foot has Keep my draft. */
  isKeepAtFoot: boolean;
}

/** What a route's details say of the last step taken in them, and the line a draft fell behind. */
export function RouteMessages({
  map,
  line,
  existing,
  panel,
  stored,
  unpublishing,
  saveBlocked,
  isKeepAtFoot,
}: RouteMessagesProps) {
  const { onKeep } = stored.keeping;
  return (
    <>
      <FormMessages
        failure={panel.error}
        onTryAgain={panel.tryAgain}
        stored={stored}
        isRetryOff={saveBlocked !== null || panel.refusal !== null || unpublishing.isBusy}
        unpublishError={unpublishing.error}
        onKeep={isKeepAtFoot ? undefined : onKeep}
      />
      {map && existing && onKeep && (
        <PublishedLine map={map} directionId={existing.id} line={line} />
      )}
    </>
  );
}

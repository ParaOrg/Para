import type { MapLibreMap } from 'maplibre-gl';

import type { DirectionRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { FormMessages } from './form-messages';
import { PublishedLine } from './published-line';
import type { useSavePanel } from './use-save-panel';
import type { useStoredDraft } from './use-stored-draft';

interface RouteMessagesProps {
  map: MapLibreMap | null;
  line: LngLat[];
  existing: DirectionRow | null;
  panel: Pick<ReturnType<typeof useSavePanel>, 'error' | 'tryAgain'>;
  stored: ReturnType<typeof useStoredDraft>;
  unpublishError: string | null;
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
  unpublishError,
  isKeepAtFoot,
}: RouteMessagesProps) {
  const { onKeep } = stored.keeping;
  return (
    <>
      <FormMessages
        failure={panel.error}
        onTryAgain={panel.tryAgain}
        stored={stored}
        unpublishError={unpublishError}
        onKeep={isKeepAtFoot ? undefined : onKeep}
      />
      {map && existing && onKeep && (
        <PublishedLine map={map} directionId={existing.id} line={line} />
      )}
    </>
  );
}

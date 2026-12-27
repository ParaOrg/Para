import type { MapLibreMap } from 'maplibre-gl';

import type { useCardCamera } from '@/features/routes/map/use-card-camera';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { liveryOf } from '@/features/routes/model/liveries';
import { directionEnds, type DirectionRow } from '@/features/routes/model/routes';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import { DeleteNote } from './delete-note';
import { HotspotActions } from './hotspot-actions';
import { HotspotCard } from './hotspot-card';
import { LockedDraft } from './locked-draft';
import { routeStatus } from './route-line-facts';
import type { useDeleteActions } from './use-delete-actions';
import { useDraftLock } from './use-draft-lock';
import { useEditHotspot } from './use-edit-hotspot';
import type { Drawing } from '../drawing/use-drawing';

type Saved = ReturnType<typeof useSavedRoutes<DirectionRow>>;
type Hotspots = ReturnType<typeof useSavedHotspots<HotspotRow>>;
type Camera = ReturnType<typeof useCardCamera<DirectionRow, HotspotRow>>;

interface StudioHotspotCardProps {
  /** The open hotspot: `hotspots.selected`, known to be there. */
  hotspot: HotspotRow;
  map: MapLibreMap | null;
  saved: Pick<Saved, 'directions' | 'selected' | 'showCard' | 'highlightCard'>;
  hotspots: Pick<Hotspots, 'hotspots' | 'hotspotsAlong' | 'linkedDirectionIds' | 'show' | 'reload'>;
  draw: Pick<Drawing, 'loadArea'>;
  height: SheetHeight;
  canEdit: boolean;
  clearOfOpen: Camera['clearOfOpen'];
  onOpenTrip: Camera['openTrip'];
  /** Take down, and where it stands. */
  deletes: Pick<ReturnType<typeof useDeleteActions>, 'onDeleteHotspot' | 'standing'>;
  /** Closes every card (Edit starts a drawing). */
  onCloseAll: () => void;
  onClose: () => void;
}

/**
 * The open hotspot read in the studio (HotspotCard), with the editor's Edit and Take down. While
 * another editor's draft holds it, that is said and neither can be pressed; signed out, neither
 * is there. It stays behind the route picked from it, for the way back.
 */
export function StudioHotspotCard({
  hotspot,
  map,
  saved,
  hotspots,
  draw,
  height,
  canEdit,
  clearOfOpen,
  onOpenTrip,
  deletes,
  onCloseAll,
  onClose,
}: StudioHotspotCardProps) {
  const { lock, hasDraft, changed, retry } = useDraftLock('hotspot', hotspot.id);
  const editing = useEditHotspot({ hotspot, map, draw, onCloseAll });
  // A draft that could not be read for Edit is not opened over: the panel says it could not check.
  const held = lock ?? (editing.hasFailed ? { state: 'unknown' as const } : null);
  const byId = new Map(saved.directions.map((v) => [v.id, v]));
  return (
    <HotspotCard
      hotspot={hotspot}
      status={routeStatus(false, hasDraft)}
      changed={lock ? null : changed}
      linked={hotspots.linkedDirectionIds(hotspot.id).flatMap((id) => byId.get(id) ?? [])}
      hotspots={hotspots}
      onRoute={(v) => onOpenTrip(v, liveryOf(v))}
      onPoint={(v) =>
        saved.highlightCard(
          v && {
            where: 'hotspot',
            card: v.id,
            from: directionEnds(v).from,
            ids: [v.id],
            livery: liveryOf(v),
          },
        )
      }
      onShown={saved.showCard}
      // Another box: the map goes there, the box clear of the card on show, as on the public map.
      onSibling={(id) => {
        saved.highlightCard(null);
        hotspots.show(id, clearOfOpen);
      }}
      notice={
        canEdit && (
          <>
            {held && (
              <LockedDraft
                kind="hotspot"
                subjectId={hotspot.id}
                lock={held}
                onRetry={() => {
                  editing.clearFailure();
                  retry();
                }}
                onSettled={() => void hotspots.reload()}
              />
            )}
            <DeleteNote standing={deletes.standing} subjectId={hotspot.id} />
          </>
        )
      }
      actions={
        canEdit && (
          <HotspotActions
            kind={hotspot.kind}
            isHeld={!!held}
            onEdit={editing.edit}
            onTakeDown={() => void deletes.onDeleteHotspot(hotspot)}
          />
        )
      }
      hidden={!!saved.selected}
      height={height}
      onClose={onClose}
    />
  );
}

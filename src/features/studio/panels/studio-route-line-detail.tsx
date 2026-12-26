import type { MapLibreMap } from 'maplibre-gl';
import type { Ref } from 'react';

import { lookAt } from '@/features/routes/map/look-at';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { isLoop, type DirectionRow } from '@/features/routes/model/routes';
import type { TripTimeline } from '@/features/routes/model/trip-timeline';
import type { SheetHeight } from '@/shared/ui/bottom-sheet';

import type { AddWay } from './add-way';
import { DeleteNote } from './delete-note';
import { DetailActions } from './detail-actions';
import { DetailMenu } from './detail-menu';
import { DetailSignboards } from './detail-signboards';
import { directionTabs } from './direction-tabs';
import { LockedDraft } from './locked-draft';
import { RouteLineDetail } from './route-line-detail';
import { aboutLine, routeFacts, routesFromHere, routeStatus, routeStops } from './route-line-facts';
import { RoutesFromHere } from './routes-from-here';
import type { useDeleteActions } from './use-delete-actions';
import { useDraftLock } from './use-draft-lock';
import { directionTitle } from '../common/direction-title';
import type { Drawing } from '../drawing/use-drawing';
import type { useFollow } from '../drawing/use-follow';
import type { SignboardLibraryDoor } from '../signboards/use-signboard-library';

type Saved = ReturnType<typeof useSavedRoutes<DirectionRow>>;
type Hotspots = ReturnType<typeof useSavedHotspots<HotspotRow>>;

interface StudioRouteLineDetailProps {
  map: MapLibreMap | null;
  /** The open direction: `saved.selected`, known to be there. */
  direction: DirectionRow;
  saved: { directions: readonly DirectionRow[] } & Pick<Saved, 'selected' | 'reload'>;
  hotspots: Pick<Hotspots, 'hotspots' | 'hotspotsAlong'>;
  draw: Pick<Drawing, 'load' | 'startExtend'>;
  /** The open direction's stops (useTripTimeline's). */
  timeline: TripTimeline;
  /** A signed-in editor; another editor's draft of the route still leaves it read-only. */
  canEdit: boolean;
  /**
   * A route that is a draft only, opened from the editor's draft: its Status reads Draft, and it
   * has no Extend, Delete or way to add, which work on approved rows.
   */
  isDraftOnly?: boolean;
  opening: ReturnType<typeof useFollow>['opening'];
  signboardLibrary: SignboardLibraryDoor;
  /** Delete, and where it stands; absent on a draft only (isDraftOnly). */
  deletes?: Pick<ReturnType<typeof useDeleteActions>, 'onDelete' | 'standing'>;
  /** Another direction of the route, or another route, in this one's place. */
  onShow: (direction: DirectionRow) => void;
  /** Adds the route's undrawn way, as its tab's ways to add it say; absent on a draft only. */
  onAddOtherWay?: (how: AddWay) => void;
  /** Where a stop looked at should sit on the map, clear of what is open. */
  clearOfOpen: () => [number, number];
  /** Its arrow, Escape and a phone's pull down: to what it was opened from. */
  onBack: () => void;
  /** Closes everything: Edit route and Extend start a drawing. */
  onClose: () => void;
  /** Kept behind the signboard library. */
  hidden?: boolean;
  height?: SheetHeight;
  ref?: Ref<HTMLDivElement>;
}

/**
 * The open direction read in the studio (RouteLineDetail), with the editor's actions: Edit route,
 * Extend, Export and ⋮'s Delete. While another editor's draft holds it, that is said and Edit route
 * waits; signed out, Export alone.
 */
export function StudioRouteLineDetail({
  map,
  direction,
  saved,
  hotspots,
  draw,
  timeline,
  canEdit,
  isDraftOnly = false,
  opening,
  signboardLibrary,
  deletes,
  onShow,
  onAddOtherWay,
  clearOfOpen,
  onBack,
  onClose,
  ...sheet
}: StudioRouteLineDetailProps) {
  const { lock, hasDraft, retry } = useDraftLock('route', direction.routeId);
  const isEditable = canEdit && !lock;
  const handleStop = (id: string) => {
    const hotspot = hotspots.hotspots.find((s) => s.id === id);
    if (hotspot) lookAt(map, hotspot.point.coordinates, clearOfOpen());
  };
  const handleTab = (id: string) => {
    const v = saved.directions.find((d) => d.id === id);
    if (v) onShow(v);
  };
  return (
    <RouteLineDetail
      {...sheet}
      label={direction.name ?? direction.route?.name ?? 'Route'}
      title={directionTitle(direction)}
      status={routeStatus(isDraftOnly, hasDraft)}
      about={aboutLine(direction)}
      menu={
        isEditable && deletes && <DetailMenu onDelete={() => void deletes.onDelete(direction)} />
      }
      tabs={directionTabs(direction, saved.directions)}
      selectedId={direction.id}
      onSelect={handleTab}
      onAddRoute={isEditable && !isDraftOnly ? onAddOtherWay : undefined}
      facts={routeFacts(direction, saved.directions, timeline)}
      notice={
        <>
          {canEdit && lock && (
            <LockedDraft
              kind="route"
              subjectId={direction.routeId}
              lock={lock}
              onRetry={retry}
              onSettled={() => void saved.reload()}
            />
          )}
          {deletes && <DeleteNote standing={deletes.standing} subjectId={direction.id} />}
        </>
      }
      actions={
        <DetailActions
          direction={direction}
          saved={saved}
          hotspots={hotspots}
          draw={draw}
          opening={opening}
          canEdit={canEdit}
          isHeld={!!lock}
          isDraftOnly={isDraftOnly}
          onClose={onClose}
        />
      }
      stops={routeStops(timeline, isLoop(direction))}
      onStop={handleStop}
      signboards={
        <DetailSignboards
          isEditable={isEditable}
          direction={direction}
          directions={saved.directions}
          hotspots={hotspots.hotspots}
          hotspotsAlong={hotspots.hotspotsAlong}
          library={signboardLibrary}
          map={map}
        />
      }
      fromHere={
        <RoutesFromHere
          key={direction.id}
          routes={routesFromHere(direction, saved.directions, hotspots.hotspots)}
          hotspots={hotspots}
          onOpen={onShow}
        />
      }
      onBack={onBack}
    />
  );
}

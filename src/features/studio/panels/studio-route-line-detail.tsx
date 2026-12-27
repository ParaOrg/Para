import type { MapLibreMap } from 'maplibre-gl';
import type { ComponentProps } from 'react';

import { lookAt } from '@/features/routes/map/look-at';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { isLoop, type DirectionRow } from '@/features/routes/model/routes';
import type { TripTimeline } from '@/features/routes/model/trip-timeline';

import type { AddWay } from './add-way';
import { DetailActions } from './detail-actions';
import { DetailBelowStops } from './detail-below-stops';
import { DetailMenu } from './detail-menu';
import { DetailNotices } from './detail-notices';
import { directionTabs } from './direction-tabs';
import { RouteLineDetail } from './route-line-detail';
import { aboutLine, routeFacts, routeStatus, routeStops } from './route-line-facts';
import type { useDeleteActions } from './use-delete-actions';
import { useDraftLock } from './use-draft-lock';
import { directionTitle } from '../common/direction-title';
import type { Drawing } from '../drawing/use-drawing';
import type { useFollow } from '../drawing/use-follow';
import type { SignboardLibraryDoor } from '../signboards/use-signboard-library';

type Saved = ReturnType<typeof useSavedRoutes<DirectionRow>>;
type Hotspots = ReturnType<typeof useSavedHotspots<HotspotRow>>;

/** `hidden`: kept behind the signboard library. */
interface StudioRouteLineDetailProps extends Pick<
  ComponentProps<typeof RouteLineDetail>,
  'hidden' | 'height' | 'ref'
> {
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
  /** A draft only, opened to read: no Extend, Delete or way to add, which work on approved rows. */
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
        <DetailNotices
          routeId={direction.routeId}
          directionId={direction.id}
          lock={canEdit ? lock : null}
          onRetry={retry}
          onSettled={() => void saved.reload()}
          standing={deletes?.standing}
        />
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
      belowStops={
        <DetailBelowStops
          canEdit={canEdit && lock?.state !== 'unknown'}
          direction={direction}
          directions={saved.directions}
          hotspots={hotspots}
          library={signboardLibrary}
          map={map}
          onOpen={onShow}
        />
      }
      onBack={onBack}
    />
  );
}

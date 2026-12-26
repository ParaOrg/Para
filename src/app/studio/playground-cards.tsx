import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { TRIP_OPENS_AT } from '@/features/routes/cards/card-stack';
import { RideMarks } from '@/features/routes/map/ride-marks';
import { openPlaceOf, openTripOf } from '@/features/routes/map/route-card-slots';
import type { RouteCardsState } from '@/features/routes/map/use-route-cards';
import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { liveryOf } from '@/features/routes/model/liveries';
import { directionLine, type DirectionRow } from '@/features/routes/model/routes';
import {
  BackToRoute,
  RouteList,
  StudioHotspotCard,
  type AddWay,
  type DraftTrip,
  type useDeleteActions,
  type useDrawing,
  type useFollow,
} from '@/features/studio';

import { PlaygroundDraftTrip } from './playground-draft-trip';
import { StudioTrip } from './studio-trip';
import { useIsInView } from './use-is-in-view';

interface PlaygroundCardsProps {
  map: MapLibreMap | null;
  draw: ReturnType<typeof useDrawing>;
  saved: ReturnType<typeof useSavedRoutes<DirectionRow>>;
  hotspots: ReturnType<typeof useSavedHotspots<HotspotRow>>;
  /** What useRouteCards keeps. */
  routeCards: RouteCardsState<DirectionRow, HotspotRow>;
  canEdit: boolean;
  /** The Playground is the map on show, not another over it. */
  isPlayground: boolean;
  /** A route that is a draft only, open from its draft (useDraftTrip). */
  draftTrip: DraftTrip | null;
  opening: ReturnType<typeof useFollow>['opening'];
  deletes: ReturnType<typeof useDeleteActions>;
  onAddOtherWay: (routeId: string, how: AddWay) => void;
}

/**
 * What the Playground has open to read: the routes on the road tapped, one of them, or a hotspot,
 * each behind the one picked from it; or a draft-only route, in their place. None while a line is
 * drawn. What is open, and what the camera does about it, is the public map's (useRouteCards).
 */
export function PlaygroundCards({
  map,
  draw,
  saved,
  hotspots,
  routeCards,
  canEdit,
  isPlayground,
  draftTrip,
  opening,
  deletes,
  onAddOtherWay,
}: PlaygroundCardsProps) {
  const { cards, camera } = routeCards;
  const { overviewButton } = camera;
  const { setIdleSnap } = cards;
  // On a phone the first sheet a tap opens rests at about half, whatever was tapped.
  useEffect(() => setIdleSnap(TRIP_OPENS_AT), [setIdleSnap]);
  const trip = openTripOf(saved, routeCards);
  const place = openPlaceOf(saved, hotspots, routeCards);
  const framed = saved.selected ? [saved.selected] : cards.choosing ? saved.candidates : [];
  const isInView = useIsInView(map, framed.map(directionLine));
  if (draw.drawing) return null;
  return (
    <>
      <RideMarks map={map} saved={saved} hotspots={hotspots} routeCards={routeCards} />
      {/* The trip comes before the hotspot's card on purpose: the suites' first `card` is then the trip. */}
      {trip && (
        <StudioTrip
          trip={trip}
          map={map}
          draw={draw}
          saved={saved}
          hotspots={hotspots}
          canEdit={canEdit}
          isPlayground={isPlayground}
          opening={opening}
          deletes={deletes}
          clearOfOpen={camera.clearOfOpen}
          onCloseAll={cards.closeAll}
          onAddOtherWay={onAddOtherWay}
        />
      )}
      {/* Keyed on the box, not only the place: the editor's card is for one box. */}
      {place && (
        <StudioHotspotCard
          key={place.hotspot.id}
          hotspot={place.hotspot}
          map={map}
          saved={saved}
          hotspots={hotspots}
          draw={draw}
          height={place.height}
          canEdit={canEdit}
          clearOfOpen={camera.clearOfOpen}
          onPickOnPlaceCard={camera.pickOnPlaceCard}
          onOpenTrip={place.openTrip}
          onDeleteHotspot={deletes.onDeleteHotspot}
          onCloseAll={cards.closeAll}
          onClose={place.close}
        />
      )}
      {cards.choosing && (
        // Another tap's things are a list of their own, unscrolled and folded out.
        <RouteList
          key={cards.choice.map((c) => c.id).join()}
          saved={saved}
          hotspots={hotspots}
          height={cards.height}
          hidden={!!saved.selected || cards.tripBehind}
          onFlip={camera.flipList}
          onPicks={camera.filterList}
          onRoute={(v) => camera.openTrip(v, liveryOf(v))}
          onHotspot={(s) => cards.openHotspot(s.id)}
          onClose={cards.closeAll}
        />
      )}
      <BackToRoute
        map={map}
        isShown={overviewButton.isShown && !isInView}
        isList={cards.choosing && !saved.selected}
        isBesideList={cards.choosing && !saved.selected}
        onBack={overviewButton.go}
      />
      {draftTrip && (
        <PlaygroundDraftTrip
          map={map}
          trip={draftTrip}
          saved={saved}
          hotspots={hotspots}
          draw={draw}
          canEdit={canEdit}
          isPlayground={isPlayground}
          opening={opening}
          clearOfOpen={camera.clearOfOpen}
        />
      )}
      {deletes.confirmDialog}
    </>
  );
}

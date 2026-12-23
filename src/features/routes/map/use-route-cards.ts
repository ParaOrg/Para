import type { MapLibreMap } from 'maplibre-gl';

import { noop } from '@/shared/utils/noop';

import type { RouteCardsOptions } from './route-cards-options';
import { useCardCamera } from './use-card-camera';
import { useCardStack } from './use-card-stack';
import { useEmptyMapTap } from './use-empty-map-tap';
import { useLitRides } from './use-lit-rides';
import { useLoopTip } from './use-loop-tip';
import { useMapFloats } from './use-map-floats';
import type { useSavedHotspots } from './use-saved-hotspots';
import type { useSavedRoutes } from './use-saved-routes';
import { useTripDetailPrefetch } from './use-trip-detail-prefetch';
import { useBackClosesCards } from '../cards/use-back-closes-cards';
import { useTripTimeline } from '../cards/use-trip-timeline';
import type { Hotspot } from '../model/hotspots';
import type { Direction } from '../model/routes';

const NO_LAYERS: readonly string[] = [];

/**
 * The route cards' shared state, for the public map and the studio: the route list, a
 * hotspot's card and the trip opened from either (useCardStack), the camera with them
 * (useCardCamera), what the lit routes wear (useLitRides), the open trip's timeline and a loop's
 * tip, and what Back, Escape and the empty map tapped close. RouteCardLayer draws it. The public
 * map leaves a trip its own way (usePublicRouteCards).
 *
 * The page calls it before its own useTurn: the cards' camera (useCardCamera) then moves before
 * the locator's camera, which runs at the page's turn after it (commit-turn.ts) and so moves last.
 */
export function useRouteCards<V extends Direction, S extends Hotspot>(
  map: MapLibreMap | null,
  saved: ReturnType<typeof useSavedRoutes<V>>,
  hotspots: ReturnType<typeof useSavedHotspots<S>>,
  {
    hush,
    where = null,
    isRidePickingOn,
    isActive = true,
    ownCard = null,
    ownLayers = NO_LAYERS,
    isCardSelectable = false,
    hiddenDirectionId = null,
    isBesideCredits = false,
    isTripBeside = false,
    fromYou = null,
    walks = null,
  }: RouteCardsOptions,
) {
  // A loop's trip leaves from where the commuter is, or the place it was opened from.
  const tipId = useLoopTip(saved.selected, hotspots, { where, openedFrom: hotspots.selected });
  // Which card is up, what stands behind what, their height and colours.
  // A way of Go here's opens whole, as its steps are the answer asked for (Figma frame 11).
  const cards = useCardStack(map, saved, hotspots, walks ? 'full' : undefined);
  // The camera with the cards: a hintuan picked on the trip, gliding there; the camera from
  // before a hotspot's card was picked, back as it is let go.
  const camera = useCardCamera(map, saved, hotspots, cards, {
    tipId,
    letGoFromYou: fromYou?.letGo,
    walks,
  });
  // A picked hintuan's ride flowing only as far as there; with no pick, a route near's split.
  const { startId } = camera.ride;
  const ridden = camera.ride.ridden ?? (startId === null ? (fromYou?.ridden ?? null) : null);
  const rides = useLitRides(
    map,
    saved,
    hotspots.hotspots,
    hiddenDirectionId,
    ridden,
    // A way of Go here’s whose ride the overview cannot cut yet stays lit, not pale: it has both its picks.
    walks ? null : startId,
    tipId,
    !isCardSelectable,
  );
  useBackClosesCards(saved, hotspots, cards, camera.backFromTrip, hush, { isActive, ownCard });
  // The empty map tapped, Escape or a pull down: the trip's ‹, which it no longer draws.
  const leaveTrip = hush(camera.backFromTrip) ?? cards.closeAll;
  const emptyTap = ownCard?.leave ?? ownCard?.close ?? (saved.selected ? leaveTrip : null);
  // Out of play with something open (the studio's other maps), an empty tap is claimed and does
  // nothing: the routes' own taps would otherwise close what waits there.
  const isWaiting = !isActive && (cards.open || ownCard !== null);
  useEmptyMapTap(map, isActive ? emptyTap : isWaiting ? noop : null, ownLayers);
  // The open trip's hintuans, worked out once per trip.
  const timeline = useTripTimeline(saved.selected, hotspots, tipId);
  const floats = useMapFloats(camera.root);
  useTripDetailPrefetch(map, cards.open);
  // The list's controls on the map, while the list is what is up.
  const listUp = cards.choosing && !saved.selected && !cards.tripBehind ? saved : null;

  return {
    cards,
    camera,
    rides,
    timeline,
    leaveTrip,
    listUp,
    floats,
    /** A hotspot's card's ‹ back to the trip it was opened over, hushed; null: no ‹. */
    backToTrip: hush(cards.backToTrip),
    /** A hotspot's card's ✕, hushed. */
    closePlace: hush(cards.closeHotspot),
    options: { isRidePickingOn, isCardSelectable, isBesideCredits, isTripBeside },
  };
}

/** What useRouteCards gives the page and RouteCards. */
export type RouteCardsState<V extends Direction, S extends Hotspot> = ReturnType<
  typeof useRouteCards<V, S>
>;

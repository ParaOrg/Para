import type { MapLibreMap } from 'maplibre-gl';
import { useRef, useState, type RefObject } from 'react';

import type { SheetHeight } from '@/shared/ui/bottom-sheet';
import type { Snap } from '@/shared/ui/sheet-gesture';
import type { LngLat } from '@/shared/utils/geo';

import { clearOfSheet } from './sheet-clear';
import { useOverview } from './use-overview';
import { useCameraBefore, useRideOverview } from './use-overviews';
import { useRideTo } from './use-ride-to';
import type { Highlight } from './use-saved-routes';
import { framedBy, type Framed } from '../cards/card-stack';
import type { PickedPlace } from '../cards/route-card-stack';
import type { Hotspot } from '../model/hotspots';
import type { Livery } from '../model/liveries';
import type { ModePicks } from '../model/mode-filter';
import { directionLine, type Direction } from '../model/routes';
import { tripRows, tripTimeline } from '../model/trip-timeline';

interface Routes<V extends Direction> {
  directions: readonly V[];
  selected: V | null;
  highlight: Highlight | null;
  litDirections: readonly V[];
  select: (id: string | null, opts?: { keepList?: boolean }) => void;
  flip: () => void;
  filterModes: (picks: ModePicks) => void;
  highlightCard: (h: Highlight | null) => void;
}

interface Hotspots<S extends Hotspot> {
  hotspots: readonly S[];
  selected: S | null;
  /** The directions that pass a hotspot (its links): what a jeep's SWITCH carries its pick by. */
  linkedDirectionIds: (hotspotId: string) => readonly string[];
  /** The hotspots a direction passes, along its line: the other way's rows a SWITCH lands on. */
  hotspotsAlong: (directionId: string, line: readonly LngLat[]) => S[];
}

interface Cards {
  snap: Snap;
  backFromTrip: (() => void) | null;
  height: SheetHeight;
  choosing: boolean;
  clearOf: (dock: RefObject<HTMLElement | null>) => () => [number, number];
  openPlace: (hotspotId: string, dock: RefObject<HTMLElement | null>) => void;
  openTrip: (v: { id: string }, livery?: Livery) => void;
}

/**
 * The camera with the cards, for both apps: a hintuan picked on a trip, the
 * map gliding there; an end picked, the ride taken in; the Overview button's
 * (useOverview); and the camera from before a RouteCard was picked on a
 * hotspot's card, back as it is let go. Choosing a route moves nothing (the
 * owner, 2026-11-23): opening a trip, leaving it, SWITCH, the filter, opening
 * the route list leave the camera where the commuter had it, and the Overview
 * button frames what is open when asked. A sheet moved: sheet-follow.ts.
 * `root` goes on the page, `tripDock` on the trip card, `hotspotDock` on a
 * hotspot's.
 *
 * `camera: false` turns those off: the overviews and the camera kept from
 * before get no map and do nothing, while a picked hintuan still glides. It
 * is fixed for the page's life, not a switch for while drawing.
 */
export function useCardCamera<V extends Direction, S extends Hotspot>(
  map: MapLibreMap | null,
  saved: Routes<V>,
  hotspots: Hotspots<S>,
  cards: Cards,
  opts: {
    camera?: boolean;
    /** A loop's tip (useLoopTip): where its trip leaves and comes back to, which a ride round it is measured from. */
    tipId?: string | null;
    /** A route near's trip let go (useFromYou's `letGo`): a trip opened any other way has no walk. */
    letGoFromYou?: () => void;
    /** The walks at either end of the open trip's ride (RouteCardsOptions). */
    walks?: readonly (readonly LngLat[])[] | null;
  } = {},
) {
  // The map the overviews and the camera kept from before move: none with
  // the camera off (see above).
  const cam = opts.camera === false ? null : map;

  // A hintuan picked on the trip card (the owner's Timeline State=Selected):
  // the camera gliding there clear of the card, and a circle popping up on it
  // — the route left whole, no get-off circles (the owner's call). The card
  // stays at its height (clearOfSheet).
  const tripDock = useRef<HTMLDivElement>(null);
  // The HintuanCard's, for a picked box to land clear of it.
  const hotspotDock = useRef<HTMLDivElement>(null);
  const ride = useRideTo(map, saved.selected, hotspots.hotspots, {
    onGlide: () => cards.clearOf(tripDock)(),
    tipId: opts.tipId ?? null,
    isTakenIn: !!opts.walks,
  });
  // The page, and the card's sheet on show in it, for what the camera keeps clear of.
  const root = useRef<HTMLDivElement>(null);
  const openSheet = () =>
    root.current?.querySelector<HTMLElement>('[data-floats]:not([hidden])') ?? null;
  // A RouteCard picked on a hotspot's card and let go: the camera the commuter had before it.
  const before = useCameraBefore(cam);
  // A ride from a start to an end (the owner's call): what the camera takes
  // in once the end is picked (pickOnTrip, endOnTrip), and what the trip's
  // Overview frames, in place of its whole route.
  const rideLine = ride.startId !== null ? (ride.ridden?.line ?? null) : null;
  const [endPicks, setEndPicks] = useState(0);
  useRideOverview(cam, rideLine && [rideLine], endPicks, openSheet, cards.snap);
  /**
   * An end picked after a start: the camera takes in the ride, the sheet left where it is (the
   * owner's rule: once raised, the commuter moves it).
   */
  const takeInTheRide = () => setEndPicks((n) => n + 1);
  // What the Overview button frames: a trip's route or ride, a picked card's routes (framedBy).
  const framed = (): Framed => {
    if (saved.selected && opts.walks) {
      const isWhole = ride.startId === null && ride.pickedId === null;
      const wayLine = ride.ridden?.line ?? (isWhole ? directionLine(saved.selected) : []);
      return { lines: [wayLine, ...opts.walks] };
    }
    const ids = saved.highlight && new Set(saved.highlight.ids);
    const picked = ids && saved.directions.filter((v) => ids.has(v.id));
    return framedBy(
      saved.selected,
      rideLine,
      hotspots.selected?.point.coordinates ?? null,
      cards.choosing,
      picked,
      saved.litDirections,
    );
  };
  // The button is for a trip, a picked RouteCard and the route list's lit routes; the name changes
  // with what it would frame, so a SWITCH or a filter starts away from the new routes' overview.
  const framing = saved.selected
    ? `trip:${saved.selected.id}:${ride.startId ?? ''}:${ride.endPicked ?? ''}`
    : saved.highlight
      ? `cards:${saved.highlight.ids.join(',')}`
      : cards.choosing && `list:${saved.litDirections.map((v) => v.id).join(',')}`;
  const overviewButton = useOverview(cam, framing || null, framed(), openSheet, cards.snap);

  return {
    root,
    tripDock,
    hotspotDock,
    ride,
    openSheet,
    overviewButton,

    /**
     * Where the commuter's own position sits as the camera follows it: clear of the card on show.
     * A resting sheet (the routes near) is kept clear of only on a phone, above it, where the
     * middle in sight is; beside it, from `@float:`, they stay at the map's middle, under the
     * ghost there (MiddleInSight), so a nudge never takes the routes near off them.
     */
    clearOfOpen: (): [number, number] => {
      if (!map) return [0, 0];
      const sheet = openSheet();
      const [x, y] = clearOfSheet(map.getContainer(), sheet, cards.snap);
      return sheet?.dataset.resting === undefined ? [x, y] : [0, y];
    },

    /** A route picked on a card: its trip, the camera left where it is, and no walk to it. */
    openTrip: (v: { id: string }, livery?: Livery) => {
      opts.letGoFromYou?.();
      cards.openTrip(v, livery);
    },

    /** The trip's ‹ (useCardStack's), the camera left where it is. Null: no ‹. */
    backFromTrip: cards.backFromTrip,

    /**
     * A row picked on the trip, or its dot on the map (useRideTo's pick). An
     * end picked after a start takes the camera in to the ride between them,
     * the sheet left where it is (the owner's rule).
     */
    pickOnTrip: (id: string | null) => {
      const isNewEnd =
        id !== null && ride.startId !== null && id !== ride.startId && id !== ride.pickedId;
      ride.pick(id);
      if (isNewEnd) takeInTheRide();
    },

    /**
     * The origin's row or the destination's on the trip (useRideTo's toEnd).
     * With a start, it is the ride's end, and the camera takes in the ride as
     * for a hintuan picked as the end (the owner's call: keep the start);
     * with none, the map glides to it.
     */
    endOnTrip: (end: 'from' | 'to') => {
      const isNewEnd = ride.startId !== null && ride.endPicked !== end;
      ride.toEnd(end);
      if (isNewEnd) takeInTheRide();
    },

    /**
     * SWITCH on a trip: the other way round, the camera left where it is. On a
     * jeep, the picked hintuan goes with it, onto a box the other way passes
     * (carryTo; the owner's call).
     */
    switchTrip: (v: Direction) => {
      const timeline = tripTimeline(
        v,
        hotspots.hotspots,
        hotspots.hotspotsAlong(v.id, directionLine(v)),
      );
      const rows = tripRows(timeline);
      ride.carryTo(v, (hotspotId) => hotspots.linkedDirectionIds(hotspotId).includes(v.id), rows);
      saved.select(v.id, { keepList: true });
    },

    /** SWITCH on the route list, the camera left where it is. */
    flipList: () => saved.flip(),

    /** The route list's filter, "Show all routes" among its choices, the camera left where it is. */
    filterList: (picks: ModePicks) => saved.filterModes(picks),

    /**
     * A trip's "Other routes": that route's trip in this one's place, the
     * sheet left where it is (the owner's rule).
     */
    otherRoute: (v: { id: string }) => saved.select(v.id, { keepList: true }),

    /**
     * A RouteCard on a hotspot's card picked, or let go: the camera from
     * before the first pick kept, and back as the last is let go.
     */
    pickOnPlaceCard: (p: PickedPlace | null) => {
      const pickedHere = saved.highlight?.where === 'hotspot';
      if (!p && pickedHere) before.back();
      else if (p && !pickedHere) before.keep();
      saved.highlightCard(p && { where: 'hotspot', ...p });
    },

    /**
     * A place's name on the map: its card opens at the height the trip's is
     * at, or a hotspot card's.
     */
    openPlace: (hotspotId: string) =>
      cards.openPlace(hotspotId, tripDock.current ? tripDock : hotspotDock),
  };
}

import { useEffect } from 'react';

import { EntrancesWhenMarked } from './entrances-when-marked';
import type { RideFacts } from './ride-facts-of';
import { TimelineRouteDetail, type TimelineRouteDetailProps } from './timeline-route-detail';
import { farePesos, type Fare } from './trip-fare';
import { TripMoreRoutes, type OtherRoute } from './trip-more-routes';
import { TripNotes } from './trip-notes';
import { TripSignboards } from './trip-signboards';
import { TripTiles } from './trip-tiles';
import { useTripTiles } from './use-trip-tiles';
import type { Direction } from '../model/direction-schema';
import type { Hotspot } from '../model/hotspots';
import { tripStations } from '../model/trip-stations';

export type TripBodyProps = Omit<TimelineRouteDetailProps, 'pickedPesos'> & {
  /** Figma's Distance tile: the whole ride's length, in metres; written `12.8km`. */
  metres: number;
  /** …and the ride between the picks, which the tile shows once an end is picked, as the fare tile does. */
  pickedMetres?: number;
  /** The fare tile's pesos for the whole ride, or FREE. Omitted when unpriced, and the tile with it. */
  fare?: Fare;
  /** …and for the ride between the picks, which the tile shows once an end is picked. */
  pickedFare?: Fare;
  /**
   * Whether the tile shows the Discounted fare, and where a tap says so: the app keeps one for every
   * trip (useFareKind). Without them, the trip keeps its own, opening on Regular, as a story does.
   */
  discounted?: boolean;
  onDiscounted?: (discounted: boolean) => void;
  /** What the trip rides, how long it takes and a train's bound, for the tiles (rideFactsOf); null, no such tiles. */
  ride?: RideFacts | null;
  /** The direction's signboards (Signboard, 4822:43834): SVG files the studio uploaded, in order. None, no card. */
  signboards?: readonly string[];
  /** The route's via, for the signboard's "Going to … via …"; absent with none. */
  via?: string;
  /** Under the stops, a line's own fixed words (LINE_NOTES): the ferry's days and where to check for a suspension. */
  note?: string;
  /**
   * The direction, the map's hotspots and where the commuter boards, when that is known, for its
   * stations' entrances over the stops. Omitted, none.
   */
  entrancesOf?: { trip: Direction; hotspots: readonly Hotspot[]; boardAt?: string | null };
  /** The other routes out of where this trip starts, behind "View N more destinations" at the top. Empty or omitted, none. */
  otherRoutes?: readonly OtherRoute[];
  /** A row tapped: that route's trip in this one's place. Without it, no rows. */
  onOtherRoute?: (id: string) => void;
  /** Said once, as the body is first on the page: a trip opened in this one's place keeps it. */
  onDrawn?: () => void;
};

/**
 * A trip's body, under its ends: the tab to the other routes out of its start (TripMoreRoutes), then
 * BottomContent (4821:40538), 16 in and 20 down: its signboards and its tiles (TripTiles,
 * useTripTiles); then its stations' entrances, its stops on the sheet's surface
 * (TimelineRouteDetail), their rows 16 in as Figma lays them, and the notes. Fetched on its own,
 * ahead of the first trip: TripDetail.
 */
export function TripBody({
  metres,
  pickedMetres,
  fare,
  pickedFare,
  discounted,
  onDiscounted,
  ride = null,
  signboards = [],
  via,
  note,
  entrancesOf,
  otherRoutes = [],
  onOtherRoute,
  onDrawn,
  ...stops
}: TripBodyProps) {
  useEffect(() => onDrawn?.(), [onDrawn]);
  // An end picked: the tiles read the ride to it. A start alone is no ride yet.
  const hasRide =
    stops.picked !== null || ((stops.start ?? null) !== null && stops.endPicked !== null);
  const tiles = useTripTiles({
    metres,
    fare,
    pickedMetres,
    pickedFare,
    hasRide,
    discounted,
    onDiscounted,
  });
  const { before = [], hintuans, after = [], start, picked, endPicked } = stops;
  const rows = [...before, ...hintuans, ...after];
  const stations =
    entrancesOf &&
    tripStations(entrancesOf.trip, entrancesOf.hotspots, {
      rows,
      start,
      boardAt: entrancesOf.boardAt,
      picked,
      endPicked,
    });
  return (
    <TripMoreRoutes
      from={stops.routeOrigin}
      routes={onOtherRoute ? otherRoutes : []}
      onRoute={(id) => onOtherRoute?.(id)}
    >
      <div className="flex w-full flex-col px-4 py-5">
        <TripSignboards
          signboards={signboards}
          routeDirection={stops.isLoop ? undefined : stops.routeDirection}
          via={via}
        />
        <TripTiles
          shown={tiles.shown}
          shownMetres={tiles.shownMetres}
          isDiscounted={tiles.isDiscounted}
          turns={tiles.turns}
          onTurn={tiles.onTurn}
          estimate={ride?.estimate}
          transportMode={ride?.transportMode}
          bound={ride?.bound}
        />
      </div>
      {/* 24 at the foot, clear of the sheet's edge; positioned, for what only a screen reader hears. */}
      <div className="relative flex w-full flex-col gap-4 pb-6">
        <EntrancesWhenMarked
          stations={stations?.ends ?? []}
          heardOnly={stations?.others}
          trip={entrancesOf?.trip ?? null}
        >
          <TimelineRouteDetail
            {...stops}
            pickedPesos={pickedFare && farePesos(pickedFare, tiles.isDiscounted)}
          />
        </EntrancesWhenMarked>
        <TripNotes note={note} />
      </div>
    </TripMoreRoutes>
  );
}

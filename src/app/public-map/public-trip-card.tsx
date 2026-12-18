import { Suspense } from 'react';

import { TripCard } from '@/features/routes/cards/trip-card';
import type { OpenTrip } from '@/features/routes/map/route-card-slots';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { Direction } from '@/features/routes/model/routes';
import { usePublishedVotes } from '@/features/routes/votes/use-published-votes';

import { TripVotes } from './lazy-parts';

interface PublicTripCardProps {
  /** The open trip, as RouteCardLayer hands it to the page. */
  trip: OpenTrip<Direction, Hotspot>;
  /** Every hotspot, for its "View N more destinations". */
  hotspots: readonly Hotspot[];
}

/**
 * The public map's trip card: the trip as RouteCardLayer opened it, and at its foot the route's
 * votes (TripVotes, fetched with the first trip), which the studio's card does not carry.
 */
export function PublicTripCard({ trip, hotspots }: PublicTripCardProps) {
  const votesByRoute = usePublishedVotes();
  const { routeId } = trip.direction;
  return (
    <TripCard
      direction={trip.direction}
      directions={trip.directions}
      hotspots={hotspots}
      timeline={trip.timeline}
      livery={trip.livery}
      onSwitch={trip.switchTrip}
      onClose={trip.leaveTrip}
      picked={trip.ride.pickedId}
      pickedMetres={trip.pickedMetres}
      pickedCode={trip.ride.pickedCode}
      start={trip.ride.startId}
      startCode={trip.ride.startCode}
      onSetStart={trip.picking?.setStart}
      onRemoveStart={trip.picking?.removeStart}
      walk={trip.walk}
      onPick={trip.picking?.pick}
      onEnd={trip.picking?.end}
      endPicked={trip.ride.endPicked}
      dockRef={trip.tripDock}
      height={trip.height}
      onOtherRoute={trip.otherRoute}
      extras={
        <Suspense fallback={null}>
          <TripVotes key={routeId} routeId={routeId} votes={votesByRoute[routeId]} />
        </Suspense>
      }
    />
  );
}

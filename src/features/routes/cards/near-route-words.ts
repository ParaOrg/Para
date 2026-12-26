import { rideFare } from '../model/fares';
import { hotspotLabel, type Hotspot } from '../model/hotspots';
import { railBound, stationCode } from '../model/rail-codes';
import { railFares } from '../model/rail-fares';
import { directionEnds, isFerry, isLoop, railLineOf, type Direction } from '../model/routes';
import type { NearRoute, NearWay } from '../model/routes-nearby';
import { directionRowParts } from '../model/row-name';
import { distanceInWords } from '../model/walk-words';

/** One way on a route near's card, in words. */
export interface NearWayWords {
  way: NearWay<Direction>;
  /** Where it goes: a place's name, or a loop's own name, said to go round. */
  end: string;
  isLoop: boolean;
  /** Under the end: a train's bound, the route's via, and where to board when not at the card's place. */
  note: string | null;
  /** On the right: how far off it is boarded, when the card's distance is not every way's, and its fare. */
  distanceAndFare: string | null;
}

/** A route near's card, in words. */
export interface NearRouteWords {
  /** How far off its nearest way is boarded, and that Para knows no fare for it yet. */
  distance: string;
  /** The place its nearest way is boarded at; null where that is on the road, far from any. */
  place: string | null;
  /** That place's station code, on a train. */
  stationCode: string | null;
  ways: readonly NearWayWords[];
}

/** What a ride from where it is boarded to where it goes costs; null where no fare rule prices it. */
function fareOf({ direction, board, rideM }: NearWay<Direction>): string | null {
  const { route } = direction;
  if (isFerry(route.mode)) return 'Free';
  const isTrain = railLineOf(direction) !== null;
  const fare = isTrain
    ? railFares(route.routeCode, hotspotLabel(board), directionEnds(direction).to)?.regular
    : rideFare(route.mode, rideM);
  return fare ?? null;
}

const placeName = (place: Hotspot | null): string | null => place && hotspotLabel(place);

/** What a route near's card says, each way's own words where the ways differ. */
export function nearRouteWords(
  { ways }: NearRoute<Direction>,
  isFromMiddle: boolean,
): NearRouteWords {
  const [nearest] = ways;
  const place = placeName(nearest.place);
  const distance = distanceInWords(nearest.distanceM);
  const isOneSpot = ways.every(
    (near) => placeName(near.place) === place && distanceInWords(near.distanceM) === distance,
  );
  const fares = ways.map(fareOf);
  const hasNoFare = fares.every((fare) => fare === null);
  const line = railLineOf(nearest.direction);
  return {
    distance: `${distance} from ${isFromMiddle ? 'the middle' : 'you'}${hasNoFare ? ' · No fare yet' : ''}`,
    place,
    stationCode: line && nearest.place && stationCode(line, hotspotLabel(nearest.place)),
    ways: ways.map((way, k) => {
      const { direction } = way;
      const { to, via } = directionRowParts(direction);
      const loop = isLoop(direction);
      const otherPlace = placeName(way.place) === place ? null : placeName(way.place);
      return {
        way,
        end: loop ? `${directionEnds(direction).from}, goes around` : to,
        isLoop: loop,
        note: joined([
          railBound(direction),
          via && `Via ${via}`,
          otherPlace && `Board at ${otherPlace}`,
        ]),
        distanceAndFare: joined([
          isOneSpot ? null : distanceInWords(way.distanceM),
          fares[k] ?? null,
        ]),
      };
    }),
  };
}

/** The parts there are, a dot between them; null with none. */
const joined = (parts: readonly (string | null)[]): string | null =>
  parts.filter(Boolean).join(' · ') || null;

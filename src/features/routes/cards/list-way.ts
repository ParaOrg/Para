import {
  HEAD_FIRST,
  listedDepartures,
  otherWayHasRoutes,
  routeCards,
  switchWord,
  wayWord,
  type Listing,
  type WayRule,
} from '../model/departures';
import { passesModePicks, type ModePicks } from '../model/mode-filter';
import { isLoop, type Direction } from '../model/routes';

/** The way round a route list shows, for the control that turns it: Vice Versa. */
export interface ListWay {
  /**
   * The way showing (wayWord), or null for no control: only loops show, which have no way back, or
   * both ways round do.
   */
  way: string | null;
  /** Where a tap leads (switchWord), the control's spoken hint. */
  wayTo: string;
  /** False when the other way round has nothing drawn: the control rests disabled. */
  isSwitchable: boolean;
}

/** How many RouteCards a list shows under the picks, as RouteCardList counts them. */
export function listedRouteCount(
  routes: readonly Direction[],
  back: boolean,
  listing: Listing,
  picks: ModePicks,
  way: WayRule = HEAD_FIRST,
): number {
  return routeCards(
    routes.filter((v) => passesModePicks(v, picks)),
    back,
    listing,
    way,
  ).length;
}

/**
 * The way round of the routes a list shows, the filter applied, as RouteCardList lists them from
 * `way`, the list's rule, for Vice Versa on the map (MapSheetControls).
 */
export function listWay(
  routes: readonly Direction[],
  back: boolean,
  listing: Listing,
  picks: ModePicks,
  way: WayRule = HEAD_FIRST,
): ListWay {
  const filtered = routes.filter((v) => passesModePicks(v, picks));
  const shown = listedDepartures(filtered, back, listing, way).flatMap((p) =>
    p.directions.map((d) => d.v),
  );
  return {
    way:
      listing === 'both-ways' || (shown.length > 0 && shown.every(isLoop)) ? null : wayWord(shown),
    wayTo: switchWord(shown),
    isSwitchable: otherWayHasRoutes(filtered, back, way),
  };
}

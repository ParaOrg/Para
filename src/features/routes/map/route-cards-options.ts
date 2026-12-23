import type { RefObject } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import type { Ridden } from './use-ride-to';
import type { Hush } from '../cards/use-back-closes-cards';
import type { CommuterWhere } from '../model/loop-tip';

/**
 * How a page wants the route cards to behave; an optional switch defaults to the public map's way.
 */
export interface RouteCardsOptions {
  /** Wraps the cards' ‹ and ✕ and Back, so going back hushes the dot's gaze (useGazeHush). */
  hush: Hush;
  /**
   * Where the commuter is, as the locator last said, read once as a loop's trip opens to choose
   * its tip (useLoopTip). A ref, as a fix renders nothing. Null, or left out, where no locator is.
   */
  where?: RefObject<CommuterWhere | null> | null;
  /** A hintuan can be picked on the trip and on the map, and a ride's start set (the env flag). */
  isRidePickingOn: boolean;
  /**
   * Whether the cards answer Back and the empty map tapped. Default true; the studio's is false
   * while it draws or shows another of its maps, the cards hidden or out of reach.
   */
  isActive?: boolean;
  /**
   * A card of the page's own standing in the cards' place, and what closes it: the empty map
   * tapped and Back close it, as they leave the studio's trip. The studio's draft-only route detail and the
   * public map's place card, whose Back shows its search's results: the empty map then only
   * `leave`s it. Default none.
   */
  ownCard?: { close: () => void; leave?: () => void } | null;
  /** Layers the page draws and answers itself (the studio's drafts): a tap on one is not empty. */
  ownLayers?: readonly string[];
  /**
   * A tap on a list's card off its rows selects it, lighting its routes with their chevrons and
   * ends; a lit route then wears them with no trip open. Kept for the studio to switch on should
   * the owner want it. Default false: the tap opens its first row's trip, and only an open trip
   * wears them.
   */
  isCardSelectable?: boolean;
  /** The direction the studio is redrawing: none of its green stretches over the draft. */
  hiddenDirectionId?: string | null;
  /**
   * On a phone the cards' controls (MapSheetControls) stand right of the map's ⓘ, which the
   * studio keeps at the bottom left. Default false: 16 in, as the public map has no ⓘ.
   */
  isBesideCredits?: boolean;
  /**
   * The open trip stands beside the map, not on it (the studio's left panel on a computer): its
   * controls stand at the map's top left, following no sheet. Default false.
   */
  isTripBeside?: boolean;
  /**
   * A route opened from the public map's Routes near (useFromYou): its line split where it is
   * boarded, drawn as the trip's ride while no hintuan is picked, and let go as a trip opens any
   * other way. Default none: the studio has no Routes near, and carries none of its code.
   */
  fromYou?: { ridden: Ridden | null; letGo: () => void } | null;
  /**
   * The walks at either end of the open trip's ride (Go here's): its overview takes them in with
   * the ride, and its picks, made as it opens, glide the camera nowhere. Default none.
   */
  walks?: readonly (readonly LngLat[])[] | null;
}

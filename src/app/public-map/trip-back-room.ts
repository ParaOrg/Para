import { ROUTE_SHEET_SHAPE } from '@/features/routes/cards/route-sheet-shape';
import type { TripSheet } from '@/features/routes/cards/timeline-route-detail-card';

/*
 * The room an open trip's back button takes on the public map (TripBackButton): its 48 at the
 * map's top left, 24 down, and what stands there otherwise beside it or under it.
 */

/**
 * On the page's root while a trip is open. The ⓘ and the scale bar, and on a wide map the cards'
 * controls, step right of the button (`--trip-back`: its 48 and 12). All of them stand under the
 * update card's folded 76 (`--trip-drop`, as `--update-drop`), and between a phone and a wide map
 * under the offline pill, which is at the top left there. A toast stands 12 under the button. The
 * last two are set on the root's children: the root is the container their widths are read from,
 * and `--toast-top` there comes after the update card's own.
 */
export function tripBackRoom(
  isTripOpen: boolean,
  isUnderUpdate: boolean,
  isUnderOfflinePill: boolean,
): string {
  if (!isTripOpen) return '';
  const room =
    '[--trip-back:3.75rem] *:[--toast-top:calc(env(safe-area-inset-top)+--spacing(21)+var(--trip-drop,0rem))]';
  if (isUnderUpdate) return `${room} [--trip-drop:5.5rem]`;
  return isUnderOfflinePill
    ? `${room} *:@wide:[--trip-drop:2rem] *:@float:[--trip-drop:0rem]`
    : room;
}

/** The strip of map over a trip at full height, so its back button covers none of it: 24, 48, 12. */
const BACK_STRIP_PX = 84;
/** What the button stands under, `--trip-drop` in px: the update card's folded 76 and 12. */
const UPDATE_DROP_PX = 88;
/** And the offline pill, where it is at the top left. */
const PILL_DROP_PX = 32;

const underBack = (stripPx: number): TripSheet => ({
  shape: { ...ROUTE_SHEET_SHAPE, isMaxFull: false, stripPx },
  closesOnPull: false,
});

const TRIP_SHEET = underBack(BACK_STRIP_PX);
const TRIP_SHEET_UNDER_UPDATE = underBack(BACK_STRIP_PX + UPDATE_DROP_PX);
const TRIP_SHEET_UNDER_PILL = underBack(BACK_STRIP_PX + PILL_DROP_PX);

/**
 * The public map's trip on its sheet: raised all the way it stops under the back button, which is
 * then in sight at every height, and a pull down from Low leaves it there, as the button and the
 * phone's Back are the ways out. `isUnderTopPill`: the offline pill is up and the map as wide as
 * `@wide:`; on a phone the pill is at the bottom, and the strip as without it. From `@float:` the
 * trip is docked at the left, with no strip.
 */
export function tripSheet(isUnderUpdate: boolean, isUnderTopPill: boolean): TripSheet {
  if (isUnderUpdate) return TRIP_SHEET_UNDER_UPDATE;
  return isUnderTopPill ? TRIP_SHEET_UNDER_PILL : TRIP_SHEET;
}

/**
 * The ⓘ hides at full height on a phone, no map to credit and the card under it, until lowered;
 * not over a trip, whose sheet leaves it its strip of map.
 */
export const CREDITS_HIDDEN_AT_FULL =
  '@max-float:group-has-[:is([data-testid=card]:not([data-floats=dock]),[data-testid=chooser],[data-testid=near])[data-snap=full]:not([hidden])]/map:hidden';

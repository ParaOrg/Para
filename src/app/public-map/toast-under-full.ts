// Where the public map's toast stands while a docked card fills the screen (ToastHost's
// `--toast-top`), so the card's first control stays in reach.

/**
 * While a place's card stands docked at full height, the toast sits 12 under its ✕ (map strip 24,
 * handle 18, ✕ 40), so the ✕ stays in reach; a trip has no ✕, and a floating card none there.
 * The trip is told apart by its docking, not by what it holds: a :has() inside the group's :has()
 * is no valid selector, and the browser empties it to one that matches nothing.
 */
export const TOAST_UNDER_FULL_CARD =
  '@max-float:group-has-[[data-testid=card][data-snap=full]:not([hidden]):not([data-floats=dock])]/map:[--toast-top:calc(env(safe-area-inset-top)+--spacing(23.5))]';

/**
 * While a trip stands at full height (`data-reaches-top`: a Go here trip, only as tall as its
 * steps, leaves the toast where it was), under its back button's strip of map (84, and
 * `--trip-drop` more under the update card: trip-back-room.ts), the toast sits 12 under the ends card's ⇅ so the
 * ⇅ stays in reach: its foot is 128.5 down the sheet (12 above the card; Start's part 12 + 24 + 2 +
 * 28 + 12; ⇅ 40 centred on the hairline), with a one-line origin. A
 * trip is the one `card` that docks: a :has() inside the group's :has() is no valid selector.
 */
export const TOAST_UNDER_FULL_TRIP =
  '@max-float:group-has-[[data-testid=card][data-floats=dock][data-snap=full][data-reaches-top]:not([hidden])]/map:[--toast-top:calc(env(safe-area-inset-top)+--spacing(56.125)+var(--trip-drop,0rem))]';

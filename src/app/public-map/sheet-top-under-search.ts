import { isPlaceSearchShown } from '@/shared/config/env';

/** Where the bar stands, as the notices place it: at the map's top, or under one of them. */
type BarPlace = 'map' | 'offlinePill' | 'update';

/** The bar under the update card if it is up, else under the offline pill if that is. */
function barPlace(isUnderUpdate: boolean, isUnderOfflinePill: boolean): BarPlace {
  if (isUnderUpdate) return 'update';
  return isUnderOfflinePill ? 'offlinePill' : 'map';
}

/*
 * What stands under the search bar (PlaceSearchBar), from its tops there and its height at rest:
 * its card's 12 padding, the field's 20 label, 6 gap and 44 box, and 12 padding, 94 in all.
 * Literal classes, so Tailwind finds them; classes on the page's root, so they are written only
 * when a notice or a card comes or goes.
 */

/**
 * How far down the floating cards start on a wide map (BottomSheet's `corner` and `dock` kinds):
 * the bar's top, its 94, and 8 more.
 */
const SHEET_TOP_UNDER = {
  map: '[--sheet-float-top:calc(env(safe-area-inset-top)+7.375rem)]',
  offlinePill: '[--sheet-float-top:calc(env(safe-area-inset-top)+9.875rem)]',
  update: '[--sheet-float-top:calc(env(safe-area-inset-top)+13.375rem)]',
} satisfies Record<BarPlace, string>;

/**
 * How far the controls of the map's top corners drop from their 24 down, to stand 8 under the bar
 * (`--search-drop`): the ⓘ (MapCreditsDock), the map-style pill (MapViewCorner), the scale bar
 * under the ⓘ (map-frame.css) and "Hide boundary" (PlaceSearchBar). The bar's top, its 94 and 8,
 * less their 24. The offline pill moves the bar down only from `@wide` (40rem). The root is that
 * container itself and cannot query its own width, but it fills the window, so the window's width
 * (`min-[40rem]:`) stands in for it.
 */
const CONTROLS_UNDER = {
  map: '[--search-drop:5.875rem]',
  offlinePill: '[--search-drop:5.875rem] min-[40rem]:[--search-drop:8.375rem]',
  update: '[--search-drop:11.875rem]',
} satisfies Record<BarPlace, string>;

/**
 * The root's classes for what stands under the bar, as the notices place it. With no bar (place
 * search off) none: the cards start at the map's very top, as Figma draws them, and the corners'
 * controls keep their 24. With a card open the bar is hidden below @float, so the controls keep
 * their 24 then too; from @float they stand clear of the bar and read no drop.
 */
export function sheetTopUnderSearch(
  isUnderUpdate: boolean,
  isUnderOfflinePill: boolean,
  isCardOpen: boolean,
): string {
  if (!isPlaceSearchShown) return '';
  const place = barPlace(isUnderUpdate, isUnderOfflinePill);
  if (isCardOpen) return SHEET_TOP_UNDER[place];
  return `${SHEET_TOP_UNDER[place]} ${CONTROLS_UNDER[place]}`;
}

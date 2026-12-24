import { isPlaceSearchShown } from '@/shared/config/env';

/** Where the search panel stands, as the notices place it: at the map's top, or under one of them. */
type PanelPlace = 'map' | 'offlinePill' | 'update';

/** The panel under the update card if it is up, else under the offline pill if that is. */
function panelPlace(isUnderUpdate: boolean, isUnderOfflinePill: boolean): PanelPlace {
  if (isUnderUpdate) return 'update';
  return isUnderOfflinePill ? 'offlinePill' : 'map';
}

/*
 * The wide map's search panel (SearchPanel, Figma 5393:3739) and the cards under it. Its head is
 * the field's 40 and 16 round it, 72 in all. Literal classes, so Tailwind finds them; the cards'
 * on the page's root, so they are written only when a notice comes or goes.
 */

/**
 * The panel's top: the map's top, or 12 under the offline pill (16 down, 28 tall), or 12 under the
 * update card (24 down, 76 tall folded).
 */
const PANEL_TOP = {
  map: 'top-[env(safe-area-inset-top)]',
  offlinePill: 'top-[calc(env(safe-area-inset-top)+3.5rem)]',
  update: 'top-[calc(env(safe-area-inset-top)+7rem)]',
} satisfies Record<PanelPlace, string>;

/**
 * How far down the floating cards start on a wide map (BottomSheet's `corner` and `dock` kinds,
 * and the explore cards): the panel's top and its 72, the cards meeting the field's head.
 */
const SHEET_TOP_UNDER = {
  map: '[--sheet-float-top:calc(env(safe-area-inset-top)+4.5rem)]',
  offlinePill: '[--sheet-float-top:calc(env(safe-area-inset-top)+8rem)]',
  update: '[--sheet-float-top:calc(env(safe-area-inset-top)+11.5rem)]',
} satisfies Record<PanelPlace, string>;

/**
 * The root's class for where the floating cards start, as the notices place the panel, a card
 * open or not: the field stays over an open card. With no search (place search off) none: the
 * cards start at the map's very top, as Figma draws them.
 */
export function sheetTopUnderSearch(isUnderUpdate: boolean, isUnderOfflinePill: boolean): string {
  if (!isPlaceSearchShown) return '';
  return SHEET_TOP_UNDER[panelPlace(isUnderUpdate, isUnderOfflinePill)];
}

/** The search panel's top class, as the notices place it (sheetTopUnderSearch's cards follow). */
export function searchPanelTop(isUnderUpdate: boolean, isUnderOfflinePill: boolean): string {
  return PANEL_TOP[panelPlace(isUnderUpdate, isUnderOfflinePill)];
}

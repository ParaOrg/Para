import { MENU_ARRIVAL, MENU_ITEM, MENU_WORDS } from '../common/menu-look';

/*
 * Looks the OSM routes page's pieces share (Figma K1, 71:815).
 */

/** A popover's card: the filters, a filter's own editor, the sorts. No wider than a phone. */
export const POPOVER_PANEL =
  'absolute top-full left-0 z-30 mt-1 max-w-[calc(100vw-2rem)] rounded-2xl bg-para-surface-raised p-3 shadow-large focus:outline-none ' +
  MENU_ARRIVAL;

/** How wide a filter's card is. */
export const FILTER_PANEL = 'w-86';

/** A row in a popover's list. */
export const MENU_ROW = `${MENU_ITEM} ${MENU_WORDS.default}`;

/** The chosen row. */
export const MENU_ROW_CHOSEN = `${MENU_ITEM} bg-para-surface-selected text-para-text-action`;

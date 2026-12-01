/*
 * Looks the OSM routes page's pieces share (Figma 4995:2708). Where Figma's value has no token,
 * the nearest token stands in and the gap is listed for the owner: the popovers' 14px corners
 * (rounded-xl, 12px) and their 0 8 12 shadow (shadow-large).
 */

/** A popover's panel: the filter menu, the date popover, the sort menu. */
export const POPOVER_PANEL =
  'absolute top-full left-0 z-30 mt-1 overflow-clip rounded-xl border border-border-primary bg-surface shadow-large';

/** A row in a popover's list: a preset, a facet, a sort. */
export const MENU_ROW =
  'flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-left text-sm/5 font-medium text-content-primary hover:bg-surface-tertiary focus-visible:outline-2 focus-visible:outline-content-primary';

/** The chosen row: the brand's pale fill and its words. */
export const MENU_ROW_CHOSEN =
  'bg-parabrand-50 font-semibold text-parabrand-800 hover:bg-parabrand-50';

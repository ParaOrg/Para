/*
 * Looks the OSM routes page's pieces share (Figma 4995:2708). The popovers' 14px corners and
 * their 0 8 12 shadow are bound to no Figma variable or effect style, so the nearest tokens stand
 * in: rounded-xl (12px) and shadow-large.
 */

/** A popover's panel: the filter menu, the date popover, the sort menu. */
export const POPOVER_PANEL =
  'absolute top-full left-0 z-30 mt-1 overflow-clip rounded-xl border border-stroke-secondary bg-bg-surface shadow-large focus:outline-none';

/** A row in a popover's list: a preset, a facet, a sort. */
export const MENU_ROW =
  'flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-sm/5 font-medium text-text-primary hover:bg-bg-fill-secondary focus-visible:outline-2 focus-visible:outline-para-border-focus';

/** The chosen row: Figma's color/parabrand/2 fill and color/parabrand/11 words. */
export const MENU_ROW_CHOSEN =
  'bg-para-surface-selected font-semibold text-para-text-action hover:bg-para-surface-selected';

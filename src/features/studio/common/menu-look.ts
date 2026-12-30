/** How a menu arrives under its button: out of the button's edge, as the map's cards do (tool-card.tsx). */
export const MENU_ARRIVAL =
  'origin-top transition-[scale,opacity] duration-base ease-enter motion-reduce:transition-none starting:scale-95 starting:opacity-0';

/** The card a menu's choices stand on (the studio's Figma, 12:395). */
export const MENU = 'rounded-xl bg-para-surface-raised p-2 shadow-large ' + MENU_ARRIVAL;

/** One choice, 32 tall: a grey ground when it is pointed at, the focus ring drawn inside it. */
export const MENU_ITEM =
  'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left font-sn-pro text-sm/5 font-medium -outline-offset-2';

/** A choice's words: plain ones, or ones that remove something. */
export const MENU_WORDS = {
  default: 'text-para-text-primary hover:bg-para-surface-hover focus-visible:bg-para-surface-hover',
  destructive:
    'text-para-text-danger hover:bg-para-status-danger focus-visible:bg-para-status-danger',
} satisfies Record<'default' | 'destructive', string>;

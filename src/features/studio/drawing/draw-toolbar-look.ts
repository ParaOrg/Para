/**
 * The strip (the studio's Figma, D2): one white strip of tools, 48 tall on a computer and 52 under
 * a finger, its groups parted by thin lines. A narrow phone narrows the tools before anything else.
 */
export const STRIP =
  'pointer-events-auto flex max-w-full items-center gap-1 rounded-xl bg-para-surface-raised p-1 shadow-large';

/** Where the strip and what is said beside it stand: over the map's top, clear of the panel. */
export const STRIP_PLACE =
  'pointer-events-none absolute inset-x-2 z-10 flex flex-col-reverse items-center gap-3 ' +
  // On a phone, and where the panel leaves no room for more, along the foot, over the sheet there.
  'bottom-[calc(max(var(--dock-foot,0px),env(safe-area-inset-bottom))+0.75rem)] ' +
  'sm:left-[calc(0.5rem+var(--panel-room,0px))] ' +
  'md:top-[calc(0.75rem+var(--map-safe-top))] md:right-4 md:bottom-auto md:left-[calc(1rem+var(--panel-room,0px))] md:flex-col ' +
  'lg:top-[calc(1rem+var(--map-safe-top))]';

const TOOL = 'flex h-11 w-11 min-w-0 items-center justify-center rounded-lg lg:size-10 *:size-5';

/** An icon alone in the strip: Undo, Redo and the ✕. */
export const ICON_TOOL = `${TOOL} text-para-icon-primary hover:bg-para-surface-hover disabled:cursor-not-allowed disabled:bg-transparent disabled:text-para-icon-disabled`;

/** The tool picked, among Move, Snap and Draw. */
export const PICKED_TOOL = `${TOOL} bg-para-action-primary text-para-icon-on-action`;

/** The thin line between two groups. */
export const STRIP_RULE = 'h-7 w-px shrink-0 bg-para-border-subtle';

/** A dark note beside the strip: what the next click does, or what has just happened. */
export const STRIP_NOTE =
  'flex min-h-10 max-w-full items-center gap-2 rounded-full bg-para-surface-inverse px-4 py-1.5 font-sn-pro text-sm/5 font-medium text-para-text-inverse';

/** A note's own button. */
export const NOTE_ACTION =
  'pointer-events-auto -my-1 -mr-2 shrink-0 rounded-full px-2 py-1 font-semibold underline underline-offset-2 hover:bg-para-surface-default/10';

/**
 * The hint over the map while a drawing came from another line (an OSM route's, an old Para
 * route's while there is no panel to say it in, an upload's), at the map's top left, past the drawing's panel. The strip and its note
 * stand over the top too, in the middle: the hint goes under them where the map is too narrow for
 * both, and on a phone, whose strip is at the foot, back up.
 */
export const LINE_SOURCE_HINT =
  'absolute left-[calc(var(--hint-gap,1rem)+var(--panel-room,0px))] z-10 flex w-72 max-w-[calc(100%-5.75rem-var(--panel-room,0px))] flex-col gap-2 overflow-y-auto ' +
  'top-[calc(1rem+var(--map-safe-top)+var(--draw-head-room,0px))] max-h-[calc(100%-2rem)] ' +
  'md:top-[calc(8.25rem+var(--map-safe-top))] md:max-h-[calc(100%-9.25rem)] ' +
  '@min-[93rem]:top-[calc(1rem+var(--map-safe-top))] @min-[93rem]:max-h-[calc(100%-2rem)] ' +
  'rounded-2xl bg-para-surface-default p-4 text-sm text-para-text-primary shadow-large';
